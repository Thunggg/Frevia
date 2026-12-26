import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { JsonWebTokenError } from '@nestjs/jwt';
import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
} from '@prisma/client/runtime/client';
import {
  AuthMessage,
  EmailVerificationType,
  ForgotPasswordBodyType,
  GetAuthorizationUrlResType,
  GetMeResType,
  GoogleUserInfo,
  JoinRoleBodyType,
  LoginBodyType,
  MessageResType,
  OauthProvider,
  RefreshTokenBodySchemaType,
  RegisterBodyType,
  RoleName,
  SendOTPBodyType,
  SwitchRoleBodyType,
  TypeOfVerificationCode,
  UserType,
} from '@shared/types';
import { addMilliseconds } from 'date-fns';
import { OAuth2Client } from 'google-auth-library';
import ms, { StringValue } from 'ms';
import { envConfig } from '../../shared/config/validate-env';
import { ServerErrorException } from '../../shared/errors/shared-message.error';
import { isAdminPermissionPath } from '../../shared/helper/admin-permission';
import { generateOTP } from '../../shared/helper/generate-otp';
import { SharedRoleRepository } from '../../shared/repositories/shared-role.repo';
import { CacheService } from '../../shared/services/cache.service';
import { EmailService } from '../../shared/services/email.service';
import { HashingService } from '../../shared/services/hashing.service';
import { TokenService } from '../../shared/services/token.service';
import {
  EmailAlreadyExistsException,
  EmailNotFoundException,
  IncorrectEmailException,
  IncorrectPasswordException,
  InvalidVerificationCodeException,
  MarketplaceRoleOnlyException,
  OTPExpiredException,
  RefreshTokenRevokedException,
  RoleAlreadyAssignedException,
  RoleNotFoundException,
  TooManyAttemptsException,
  UniqueViolationException,
  UserBannedException,
} from './auth.error';
import { AuthRepository } from './auth.repo';

export const AUTH_ME_CACHE_PREFIX = 'auth:me:';
const AUTH_ME_CACHE_TTL_SECONDS = 45;
const OTP_VERIFY_FAIL_PREFIX = 'auth:otp-fail:';
const MAX_OTP_VERIFY_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly otpVerifyFailures = new Map<
    string,
    { count: number; expiresAt: number }
  >();
  public oauth2Client: OAuth2Client;

  constructor(
    private readonly hashingService: HashingService,
    private readonly emailService: EmailService,
    private readonly sharedRoleRepository: SharedRoleRepository,
    private readonly authRepository: AuthRepository,
    private readonly tokenService: TokenService,
    @Optional() private readonly cacheService?: CacheService,
  ) {
    this.oauth2Client = new OAuth2Client({
      clientId: envConfig.GOOGLE_CLIENT_ID,
      clientSecret: envConfig.GOOGLE_CLIENT_SECRET,
      redirectUri: envConfig.GOOGLE_REDIRECT_URL,
    });
  }

  async register(
    body: RegisterBodyType,
  ): Promise<
    Omit<UserType, 'password' | 'createdAt' | 'updatedAt' | 'deletedAt'>
  > {
    try {
      const { email, code, password, fullName, role } = body;

      this.logger.log(`Register attempt for email: ${email}`);

      // 1. Kiểm tra xem user đã tồn tại (kể cả đã xóa mềm) hay chưa
      const existingUser = await this.findExistingUserByEmail(email);

      if (existingUser?.isBanned) {
        this.logger.warn(`Banned user attempted to register: ${email}`);
        throw UserBannedException();
      }

      if (existingUser) {
        throw EmailAlreadyExistsException();
      }

      // 2. Xác thực mã OTP
      await this.validateVerificationCode({
        code,
        email,
        type: TypeOfVerificationCode.EMAIL_VERIFICATION,
      });

      // 3. Tạo User trong transaction
      let roleId: number;
      if (role === RoleName.CLIENT) {
        roleId = await this.sharedRoleRepository.getClientRoleId();
      } else if (role === RoleName.FREELANCER) {
        roleId = await this.sharedRoleRepository.getFreelancerRoleId();
      } else {
        throw MarketplaceRoleOnlyException();
      }

      const hashedPassword = await this.hashingService.hash(password as string);

      const result = await this.authRepository.createUserAndRegister(
        {
          code,
          type: TypeOfVerificationCode.EMAIL_VERIFICATION,
          email,
        },
        {
          email,
          password: hashedPassword,
          fullName,
          roleId,
          roleName: role,
        },
      );

      this.logger.log(
        `User registered successfully: ${email} (id=${result.id})`,
      );
      return result;
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw UniqueViolationException();
      } else if (error instanceof PrismaClientValidationError) {
        this.logger.error('PrismaClientValidationError during register', error);
        throw ServerErrorException();
      }
      throw error;
    }
  }

  async sendOTP(body: SendOTPBodyType): Promise<MessageResType> {
    try {
      const { email, type } = body;

      this.logger.log(`Send OTP request: email=${email}, type=${type}`);

      const [user, record] = await Promise.all([
        this.authRepository.findUserByEmail(email),
        this.authRepository.findVerificationCodeByEmailAndType(email, type),
      ]);

      if (type === TypeOfVerificationCode.EMAIL_VERIFICATION) {
        const existingEmailUser =
          user ??
          (await this.authRepository.findUserByEmailIncludingDeleted?.(email));
        if (existingEmailUser?.isBanned) {
          throw UserBannedException();
        }
        if (existingEmailUser) {
          throw EmailAlreadyExistsException();
        }
      }

      if (type === TypeOfVerificationCode.PASSWORD_RESET && !user) {
        throw EmailNotFoundException();
      }

      // Kiểm tra xem nếu đang bị block attempt mà đã hết thời gian block thì reset lại cho người dùng
      const ATTEMPT_WINDOW_MS = ms(
        envConfig.OTP_ATTEMPT_WINDOW as StringValue,
      ) as number;
      const now = new Date();

      const windowExpired =
        record &&
        now.getTime() - record.createdAt.getTime() > ATTEMPT_WINDOW_MS;

      if (record && record.attempts >= 5 && !windowExpired) {
        this.logger.warn(`OTP rate limit exceeded for email: ${email}`);
        throw TooManyAttemptsException();
      }

      // Tạo mã OTP
      const code = generateOTP();
      const expiresAt = addMilliseconds(
        now,
        ms(envConfig.OTP_EXPIRES_IN as StringValue) as number,
      );
      const newAttempts = !record || windowExpired ? 1 : record.attempts + 1;

      // Gửi email trước khi lưu DB: nếu SMTP thất bại thì không ghi mã OTP hay cộng attempts oan.
      await this.emailService.sendOTP({ email, code });

      await this.authRepository.upsertVerificationCode({
        email,
        type,
        code,
        expiresAt,
        attempts: newAttempts,
      });

      this.clearOtpVerifyFailures(email, type);

      this.logger.log(`OTP sent successfully to: ${email}`);
      return { message: 'OTP sent successfully' };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw UniqueViolationException();
      } else if (error instanceof PrismaClientValidationError) {
        this.logger.error('PrismaClientValidationError during sendOTP', error);
        throw ServerErrorException();
      }
      throw error;
    }
  }

  async login(
    body: LoginBodyType & { userAgent: string; ipAddress: string },
  ): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    try {
      const { email, password, userAgent, ipAddress } = body;

      this.logger.log(`Login attempt: email=${email}, ip=${ipAddress}`);

      const user = await this.authRepository.findUserForLogin(email);

      // check 2 trường hợp là user không tồn tại hoặc user đăng ký qua OAuth
      if (!user) {
        this.logger.warn(`Login failed — email not found: ${email}`);
        throw IncorrectEmailException();
      }

      if (!user.password) {
        throw IncorrectPasswordException();
      }

      const isPasswordValid = await this.hashingService.verify(
        password as string,
        user.password,
      );

      if (!isPasswordValid) {
        this.logger.warn(`Login failed — wrong password: email=${email}`);
        throw IncorrectPasswordException();
      }

      if (user.isBanned) {
        this.logger.warn(`Banned user attempted to login: ${email}`);
        throw UserBannedException();
      }

      // Lấy ra role của user
      const primaryRole = user.role;
      if (!primaryRole) {
        throw RoleNotFoundException();
      }

      const { accessToken, refreshToken } =
        await this.generateAccessAndRefreshTokens({
          userId: user.id,
          roleId: primaryRole.id,
          roleName: primaryRole.name,
          userAgent,
          ipAddress,
        });

      this.logger.log(
        `Login successful: userId=${user.id}, role=${primaryRole.name}`,
      );
      return { accessToken, refreshToken };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw UniqueViolationException();
      } else if (error instanceof PrismaClientValidationError) {
        this.logger.error('PrismaClientValidationError during login', error);
        throw ServerErrorException();
      }
      throw error;
    }
  }

  private async generateAccessAndRefreshTokens({
    userId,
    roleId,
    roleName,
    userAgent,
    ipAddress,
  }: {
    userId: number;
    roleId: number;
    roleName: string;
    userAgent: string;
    ipAddress: string;
  }) {
    // 1) Tạo refresh token trước
    const refreshToken = await this.tokenService.signRefreshToken({ userId });

    // 2) Lưu session vào DB để lấy session.id
    const session = await this.authRepository.createSession({
      userId,
      refreshToken,
      deviceInfo: userAgent,
      ipAddress: ipAddress,
      expiresAt: addMilliseconds(
        new Date(),
        ms(envConfig.REFRESH_TOKEN_EXPIRES_IN as StringValue) as number,
      ),
    });

    // 3) Access token mang sessionId → biết đây là session nào đang dùng
    const accessToken = await this.tokenService.signAccessToken({
      userId,
      roleId,
      roleName,
      sessionId: session.id,
    });

    return { accessToken, refreshToken };
  }

  async refreshToken(
    payload: RefreshTokenBodySchemaType & {
      userAgent: string;
      ipAddress: string;
    },
  ): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    try {
      // Verify refresh token
      const { userId } = await this.tokenService.verifyRefreshToken(
        payload.refreshToken,
      );

      // Kiểm tra refresh token có tồn tại trong DB hay ko
      const refreshTokenIsInDB =
        await this.authRepository.findUniqueRefreshTokenIncludeUserRole({
          refreshToken: payload.refreshToken,
        });

      // Kiểm tra token có tồn tại và userId gửi lên có đúng với userId trong db hay ko
      if (!refreshTokenIsInDB || refreshTokenIsInDB.user.id !== userId) {
        throw RefreshTokenRevokedException();
      }

      // Xóa TRƯỚC, đảm bảo không còn request nào khác dùng lại token này
      await this.authRepository.deleteSessionByRefreshToken({
        refreshToken: payload.refreshToken,
        userId,
      });

      if (
        refreshTokenIsInDB.user.isBanned ||
        refreshTokenIsInDB.user.deletedAt
      ) {
        this.logger.warn(
          `Banned user attempted to refresh token: userId=${userId}`,
        );
        throw UserBannedException();
      }

      const tokens = await this.generateAccessAndRefreshTokens({
        userId,
        roleId: refreshTokenIsInDB.user.role.id,
        roleName: refreshTokenIsInDB.user.role.name,
        userAgent: payload.userAgent,
        ipAddress: payload.ipAddress,
      });

      return tokens;
    } catch (error: unknown) {
      // Lỗi P2002 là lỗi unique trong database.
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw UniqueViolationException();
      }
      // Lỗi P2025 là lỗi record not found trong database.
      else if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw RefreshTokenRevokedException();
      } else if (error instanceof PrismaClientValidationError) {
        throw ServerErrorException();
      } else if (error instanceof JsonWebTokenError) {
        throw RefreshTokenRevokedException();
      }
      throw error;
    }
  }

  async logout(refreshToken: string): Promise<MessageResType> {
    try {
      const { userId } =
        await this.tokenService.verifyRefreshToken(refreshToken);

      this.logger.log(`Logout request: userId=${userId}`);
      await this.authRepository.deleteSessionByRefreshToken({
        refreshToken,
        userId,
      });
      this.logger.log(`Logout successful: userId=${userId}`);
      return { message: 'logout successfully' };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        // Session không tồn tại (đã logout trước đó, hoặc refreshToken sai)
        throw RefreshTokenRevokedException();
      } else if (error instanceof PrismaClientValidationError) {
        this.logger.error('PrismaClientValidationError during logout', error);
        throw ServerErrorException();
      } else if (error instanceof JsonWebTokenError) {
        throw RefreshTokenRevokedException();
      }
      throw error;
    }
  }

  async forgotPassword(
    payload: ForgotPasswordBodyType,
  ): Promise<MessageResType> {
    const { code, email, newPassword } = payload;

    this.logger.log(`Forgot password request: email=${email}`);

    // Kiểm tra xem user có tồn tại hay không
    const user = await this.authRepository.findUserForLogin(email as string);

    if (!user) {
      throw EmailNotFoundException();
    }

    // Kiểm tra xem user có bị ban hay không
    if (user.isBanned) {
      this.logger.warn(`Banned user attempted forgot password: ${email}`);
      throw UserBannedException();
    }

    // kiểm tra mã otp có hợp lệ hay không
    await this.validateVerificationCode({
      email,
      code,
      type: TypeOfVerificationCode.PASSWORD_RESET,
    });

    const passwordHashed = await this.hashingService.hash(newPassword);

    await Promise.all([
      this.authRepository.update({ id: user.id }, { password: passwordHashed }),
      this.authRepository.deleteVerifycationCode({
        email,
        type: TypeOfVerificationCode.PASSWORD_RESET,
      }),
    ]);

    this.logger.log(`Password reset successful: userId=${user.id}`);
    return {
      message: 'Update password successfully',
    };
  }

  private async findExistingUserByEmail(email: string) {
    const activeUser = await this.authRepository.findUserByEmail(email);
    if (activeUser) {
      return activeUser;
    }
    return this.authRepository.findUserByEmailIncludingDeleted?.(email) ?? null;
  }

  private otpFailKey(email: string, type: TypeOfVerificationCode): string {
    return `${OTP_VERIFY_FAIL_PREFIX}${type}:${email.trim().toLowerCase()}`;
  }

  private getOtpVerifyFailures(
    email: string,
    type: TypeOfVerificationCode,
  ): number {
    const key = this.otpFailKey(email, type);
    if (this.cacheService) {
      return this.cacheService.get<number>(key) ?? 0;
    }
    const entry = this.otpVerifyFailures.get(key);
    if (!entry || Date.now() > entry.expiresAt) {
      this.otpVerifyFailures.delete(key);
      return 0;
    }
    return entry.count;
  }

  private incrementOtpVerifyFailures(
    email: string,
    type: TypeOfVerificationCode,
  ): number {
    const key = this.otpFailKey(email, type);
    const nextCount = this.getOtpVerifyFailures(email, type) + 1;
    const ttlMs = ms(envConfig.OTP_EXPIRES_IN as StringValue) as number;
    const ttlSeconds = Math.max(60, Math.ceil(ttlMs / 1000));

    if (this.cacheService) {
      this.cacheService.set(key, nextCount, ttlSeconds);
    } else {
      this.otpVerifyFailures.set(key, {
        count: nextCount,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
    }
    return nextCount;
  }

  private clearOtpVerifyFailures(
    email: string,
    type: TypeOfVerificationCode,
  ): void {
    const key = this.otpFailKey(email, type);
    this.cacheService?.del(key);
    this.otpVerifyFailures.delete(key);
  }

  async validateVerificationCode(uniqueValue: {
    email: string;
    code: string;
    type: TypeOfVerificationCode;
  }): Promise<
    Pick<
      EmailVerificationType,
      'id' | 'attempts' | 'code' | 'type' | 'expiresAt' | 'createdAt'
    >
  > {
    if (
      this.getOtpVerifyFailures(uniqueValue.email, uniqueValue.type) >=
      MAX_OTP_VERIFY_ATTEMPTS
    ) {
      throw TooManyAttemptsException();
    }

    const verifycationOTP = await this.authRepository.findVerificationCode({
      email: uniqueValue.email,
      code: uniqueValue.code,
      type: uniqueValue.type,
    });

    if (!verifycationOTP) {
      const failCount = this.incrementOtpVerifyFailures(
        uniqueValue.email,
        uniqueValue.type,
      );
      if (failCount >= MAX_OTP_VERIFY_ATTEMPTS) {
        await this.authRepository
          .deleteVerifycationCode({
            email: uniqueValue.email,
            type: uniqueValue.type,
          })
          .catch(() => null);
        throw TooManyAttemptsException();
      }
      throw InvalidVerificationCodeException();
    }

    if (verifycationOTP.expiresAt < new Date()) {
      throw OTPExpiredException();
    }

    this.clearOtpVerifyFailures(uniqueValue.email, uniqueValue.type);
    return verifycationOTP;
  }

  async getMe(userId: number): Promise<GetMeResType> {
    if (this.cacheService) {
      return this.cacheService.wrap(
        `${AUTH_ME_CACHE_PREFIX}${userId}`,
        () => this.loadMe(userId),
        AUTH_ME_CACHE_TTL_SECONDS,
      );
    }
    return this.loadMe(userId);
  }

  private async loadMe(userId: number): Promise<GetMeResType> {
    const user = await this.authRepository.findUserById(userId);

    if (!user) {
      throw new NotFoundException([
        { message: AuthMessage.EMAIL_NOT_FOUND, path: 'userId' },
      ]);
    }

    if (user.isBanned || user.deletedAt) {
      throw UserBannedException();
    }

    const userRole = user.role;

    const permissionsSet = new Set<string>();
    const modulesSet = new Set<string>();

    const isMarketplaceRole =
      userRole?.name === RoleName.CLIENT ||
      userRole?.name === RoleName.FREELANCER;

    if (userRole?.name === RoleName.ADMIN) {
      permissionsSet.add('*');
    }

    if (!isMarketplaceRole && userRole && 'rolePermissions' in userRole) {
      const rps =
        (
          userRole as {
            rolePermissions?: Array<{
              permission?: {
                method?: string;
                path?: string;
                module?: string | null;
                deletedAt?: Date | null;
              } | null;
            }>;
          }
        ).rolePermissions ?? [];

      for (const rp of rps) {
        if (
          rp.permission &&
          !rp.permission.deletedAt &&
          rp.permission.path &&
          isAdminPermissionPath(rp.permission.path, rp.permission.method)
        ) {
          if (rp.permission.method) {
            permissionsSet.add(`${rp.permission.method} ${rp.permission.path}`);
          }
          permissionsSet.add(rp.permission.path);
          if (rp.permission.module) {
            modulesSet.add(rp.permission.module.toUpperCase());
          }
        }
      }
    }

    const roles: GetMeResType['roles'] = userRole
      ? [
          {
            id: userRole.id,
            name: userRole.name,
            description: userRole.description,
            isPrimary: true,
          },
        ]
      : [];

    if (isMarketplaceRole && userRole) {
      const ownedRoles =
        (
          user as {
            userRoles?: Array<{
              role: {
                id: number;
                name: string;
                description: string | null;
              };
            }>;
          }
        ).userRoles ?? [];

      for (const assignment of ownedRoles) {
        const assignedRole = assignment.role;
        if (
          assignedRole &&
          assignedRole.id !== userRole.id &&
          (assignedRole.name === RoleName.CLIENT ||
            assignedRole.name === RoleName.FREELANCER)
        ) {
          roles.push({
            id: assignedRole.id,
            name: assignedRole.name,
            description: assignedRole.description,
            isPrimary: false,
          });
        }
      }
    }

    return {
      id: user.id,
      email: user.email,
      isBanned: user.isBanned,
      profile: user.profile
        ? {
            id: user.profile.id,
            displayName: user.profile.displayName,
            avatarUrl: user.profile.avatarUrl,
            profileCompletionPercent: user.profile.profileCompletionPercent ?? 0,
          }
        : null,
      roles,
      permissions: Array.from(permissionsSet),
      permissionModules: Array.from(modulesSet),
    };
  }

  async switchRole(
    userId: number,
    sessionId: number,
    body: SwitchRoleBodyType,
  ) {
    const result = await this.authRepository.switchMarketplaceRole(
      userId,
      body.role,
    );

    if (result.status === 'user-not-found') {
      throw new NotFoundException([
        { message: AuthMessage.EMAIL_NOT_FOUND, path: 'userId' },
      ]);
    }
    if (result.status === 'banned') {
      throw UserBannedException();
    }
    if (result.status === 'forbidden') {
      throw MarketplaceRoleOnlyException();
    }
    if (result.status === 'not-owned') {
      throw RoleNotFoundException();
    }

    this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${userId}`);

    const accessToken = await this.tokenService.signAccessToken({
      userId,
      roleId: result.role.id,
      roleName: result.role.name,
      sessionId,
    });

    return { accessToken };
  }

  async joinRole(userId: number, sessionId: number, body: JoinRoleBodyType) {
    try {
      const result = await this.authRepository.joinMarketplaceRole(
        userId,
        body.role,
      );

      if (result.status === 'user-not-found') {
        throw new NotFoundException([
          { message: AuthMessage.EMAIL_NOT_FOUND, path: 'userId' },
        ]);
      }
      if (result.status === 'banned') {
        throw UserBannedException();
      }
      if (result.status === 'forbidden') {
        throw MarketplaceRoleOnlyException();
      }
      if (result.status === 'role-not-found') {
        throw RoleNotFoundException();
      }
      if (result.status === 'already-assigned') {
        throw RoleAlreadyAssignedException();
      }

      this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${userId}`);

      const accessToken = await this.tokenService.signAccessToken({
        userId,
        roleId: result.role.id,
        roleName: result.role.name,
        sessionId,
      });

      return { accessToken };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw RoleAlreadyAssignedException();
      }
      throw error;
    }
  }

  private sanitizeRedirectPath(redirect?: string): string | undefined {
    if (
      redirect &&
      redirect.length <= 500 &&
      redirect.startsWith('/') &&
      !redirect.startsWith('//') &&
      !redirect.startsWith('/login') &&
      !redirect.startsWith('/register')
    ) {
      return redirect;
    }
    return undefined;
  }

  getAuthorizationUrl(payload: {
    userAgent: string;
    ip: string;
    role?: string;
    redirect?: string;
  }): GetAuthorizationUrlResType {
    const { userAgent, ip, role } = payload;
    const safeRedirect = this.sanitizeRedirectPath(payload.redirect);

    const scopes = [
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/userinfo.email',
    ];

    const state = Buffer.from(
      JSON.stringify({
        userAgent,
        ip,
        ...(role ? { role } : {}),
        ...(safeRedirect ? { redirect: safeRedirect } : {}),
      }),
    ).toString('base64url');

    const authorizationUrl = this.oauth2Client.generateAuthUrl({
      // 'online' (default) or 'offline' (gets refresh_token)
      access_type: 'offline',
      /** Pass in the scopes array defined above.
       * Alternatively, if only one scope is needed, you can pass a scope URL as a string */
      scope: scopes,
      // Enable incremental authorization. Recommended as a best practice.
      include_granted_scopes: true,
      // Include the state parameter to reduce the risk of CSRF attacks.
      state: state,
    });

    return { url: authorizationUrl };
  }

  async googleCallback(payload: { code: string; state: string }): Promise<{
    accessToken: string;
    refreshToken: string;
    redirect?: string;
  }> {
    const { code } = payload;

    let userAgent = 'Unknown';
    let ip = 'Unknown';
    let selectedRole: (typeof RoleName)[keyof typeof RoleName] =
      RoleName.CLIENT;
    let safeRedirect: string | undefined;

    try {
      const clientInfor = JSON.parse(
        Buffer.from(payload.state, 'base64url').toString(),
      );

      userAgent = clientInfor.userAgent ?? 'Unknown';
      ip = clientInfor.ip ?? 'Unknown';
      if (
        clientInfor.role === RoleName.FREELANCER ||
        clientInfor.role === RoleName.CLIENT
      ) {
        selectedRole = clientInfor.role;
      }
      safeRedirect = this.sanitizeRedirectPath(
        typeof clientInfor.redirect === 'string'
          ? clientInfor.redirect
          : undefined,
      );
    } catch (error) {
      this.logger.error('Error parsing client information', error);
    }

    const { tokens } = await this.oauth2Client.getToken(code as string);
    this.oauth2Client.setCredentials(tokens);

    const { data } = await this.oauth2Client.request<GoogleUserInfo>({
      url: 'https://www.googleapis.com/oauth2/v2/userinfo',
      method: 'GET',
    });

    if (!data.email) {
      throw EmailNotFoundException();
    }

    const googleEmail = (data.email as string).trim().toLowerCase();

    let user =
      await this.authRepository.findUserByEmailIncludeRole(googleEmail);

    // Nếu user không tồn tại (active) -> kiểm tra email từng xóa mềm trước khi tạo mới trong transaction
    if (!user) {
      const deletedUser =
        await this.authRepository.findUserByEmailIncludingDeleted?.(
          googleEmail,
        );
      if (deletedUser?.isBanned) {
        this.logger.warn(
          `Banned deleted user attempted to login via Google: ${googleEmail}`,
        );
        throw UserBannedException();
      }
      if (deletedUser) {
        throw EmailAlreadyExistsException();
      }

      const roleId =
        selectedRole === RoleName.FREELANCER
          ? await this.sharedRoleRepository.getFreelancerRoleId()
          : await this.sharedRoleRepository.getClientRoleId();

      // Tạo user mới cùng OauthAccount atomically trong transaction
      user = await this.authRepository.createUserAndRegisterGoogle({
        email: googleEmail,
        fullName: data.name as string,
        roleId,
        roleName: selectedRole,
        provider: OauthProvider.GOOGLE,
        providerUserId: data.id as string,
      });
    }

    if (user.isBanned) {
      this.logger.warn(
        `Banned user attempted to login via Google: ${data.email}`,
      );
      throw UserBannedException();
    }

    const primaryRole = user.role;
    if (!primaryRole) {
      throw RoleNotFoundException();
    }

    const { accessToken, refreshToken } =
      await this.generateAccessAndRefreshTokens({
        userId: user.id,
        roleId: primaryRole.id,
        roleName: primaryRole.name,
        userAgent: userAgent,
        ipAddress: ip,
      });

    return {
      accessToken,
      refreshToken,
      ...(safeRedirect ? { redirect: safeRedirect } : {}),
    };
  }
}
