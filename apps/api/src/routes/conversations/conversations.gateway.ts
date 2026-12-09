import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { z } from 'zod';
import { envConfig } from '../../shared/config/validate-env';
import { PrismaService } from '../../shared/services/prisma.service';
import { TokenService } from '../../shared/services/token.service';
import { NotificationRealtimeService } from '../../shared/services/notification-realtime.service';
import { ConversationService } from './conversations.service';
import { type DirectMessageType, MessageAttachmentSchema } from '@shared/types';

const IdOrSlugSchema = z.union([
  z.number().int().positive(),
  z.string().min(1),
]);

const SendMessagePayloadSchema = z
  .object({
    conversationId: IdOrSlugSchema,
    message: z.string().max(2000).default(''),
    attachment: MessageAttachmentSchema.optional(),
  })
  .refine((data) => data.message.length > 0 || Boolean(data.attachment), {
    message: 'Message or attachment is required',
  });

const MarkAsReadPayloadSchema = z.object({
  conversationId: IdOrSlugSchema,
});

const HideConversationPayloadSchema = z.object({
  conversationId: IdOrSlugSchema,
});

const DeleteMessagePayloadSchema = z.object({
  conversationId: IdOrSlugSchema,
  messageId: z.number().int().positive(),
});

const TypingPayloadSchema = z.object({
  conversationId: IdOrSlugSchema,
  isTyping: z.boolean(),
});

type SocketPayloadUser = { userId: number };

const buildSocketCorsOrigins = (): string | string[] => {
  const configured = envConfig.NEXT_URL?.trim();
  if (!configured) return '*';
  const origins = new Set<string>([configured]);
  if (configured.includes('://localhost')) {
    origins.add(configured.replace('://localhost', '://127.0.0.1'));
  } else if (configured.includes('://127.0.0.1')) {
    origins.add(configured.replace('://127.0.0.1', '://localhost'));
  }
  return Array.from(origins);
};

@Injectable()
@WebSocketGateway({
  namespace: 'conversations',
  cors: {
    origin: buildSocketCorsOrigins(),
    credentials: true,
  },
})
export class ConversationsGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ConversationsGateway.name);
  private unsubscribeNotification?: () => void;

  constructor(
    private readonly conversationService: ConversationService,
    private readonly tokenService: TokenService,
    private readonly notificationRealtime: NotificationRealtimeService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  onModuleInit() {
    this.unsubscribeNotification = this.notificationRealtime.subscribe(
      ({ userId, notification }) => {
        this.server.to(`user:${userId}`).emit('notification:new', notification);
      },
    );
  }

  onModuleDestroy() {
    this.unsubscribeNotification?.();
  }

  // Xác thực khi client kết nối bằng JWT access token, sau đó join room của user
  async handleConnection(client: Socket) {
    try {
      const authToken = client.handshake.auth?.token;
      const headerToken =
        client.handshake.headers?.authorization?.split(' ')[1];
      const token: string | undefined =
        typeof authToken === 'string' ? authToken : headerToken;

      if (!token) {
        throw new UnauthorizedException();
      }

      const payload = await this.tokenService.verifyAccessToken(token);

      // Xác minh phiên vẫn còn hiệu lực và tài khoản chưa bị khóa / xóa
      if (this.prisma) {
        const session = await this.prisma.session.findUnique({
          where: { id: payload.sessionId },
          select: {
            id: true,
            user: {
              select: {
                isBanned: true,
                deletedAt: true,
              },
            },
          },
        });
        if (
          !session ||
          !session.user ||
          session.user.isBanned ||
          session.user.deletedAt
        ) {
          throw new UnauthorizedException('Session revoked or user banned');
        }
      }

      client.data.userId = payload.userId;

      // Mỗi user có 1 room riêng: user:{userId}
      await client.join(`user:${payload.userId}`);

      this.logger.log(`Socket connected: user ${payload.userId}`);
    } catch (error) {
      this.logger.warn(
        `Socket connection rejected: ${(error as Error).message}`,
      );
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(
      `Socket disconnected: ${(client.data as SocketPayloadUser)?.userId ?? 'unknown'}`,
    );
  }

  // Broadcast tin nhắn mới được gửi qua REST fallback để cả 2 phía thấy realtime
  async broadcastMessageSent(
    conversationIdOrSlug: number | string,
    senderId: number,
    savedMessage: DirectMessageType,
  ) {
    if (!this.server) return;
    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationIdOrSlug,
        senderId,
      );
      const receiverId =
        conversation.participant1 === senderId
          ? conversation.participant2
          : conversation.participant1;

      this.server
        .to(`user:${senderId}`)
        .to(`user:${receiverId}`)
        .emit('message:new', {
          conversationId: conversation.id,
          message: savedMessage,
        });

      await Promise.all([
        this.emitConversationUpdated(conversation.id, senderId),
        this.emitConversationUpdated(conversation.id, receiverId),
      ]);
    } catch (error) {
      this.logger.warn(
        `Failed to broadcast REST message: ${(error as Error).message}`,
      );
    }
  }

  // Broadcast tin nhắn bị xóa qua REST fallback
  async broadcastMessageDeleted(
    conversationIdOrSlug: number | string,
    userId: number,
    messageId: number,
  ) {
    if (!this.server) return;
    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationIdOrSlug,
        userId,
      );
      const otherUserId =
        conversation.participant1 === userId
          ? conversation.participant2
          : conversation.participant1;

      this.server
        .to(`user:${userId}`)
        .to(`user:${otherUserId}`)
        .emit('message:deleted', {
          conversationId: conversation.id,
          messageId,
        });

      await this.emitConversationUpdated(conversation.id, userId);
      await this.emitConversationUpdated(conversation.id, otherUserId);
    } catch (error) {
      this.logger.warn(
        `Failed to broadcast REST message deletion: ${(error as Error).message}`,
      );
    }
  }

  // Gửi tin nhắn realtime
  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const senderId = (client.data as SocketPayloadUser).userId;

    if (!senderId) {
      return { success: false };
    }

    const parsed = SendMessagePayloadSchema.safeParse(payload);

    if (!parsed.success) {
      client.emit('message:error', {
        message: 'Invalid message payload',
        details: parsed.error.flatten(),
      });
      return { success: false };
    }

    const { conversationId, message, attachment } = parsed.data;

    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationId,
        senderId,
      );

      const savedMessage = await this.conversationService.sendMessage(
        senderId,
        conversationId,
        message,
        attachment,
      );

      const receiverId =
        conversation.participant1 === senderId
          ? conversation.participant2
          : conversation.participant1;

      // Gửi tin nhắn mới tới cả 2 người trong hội thoại
      this.server
        .to(`user:${senderId}`)
        .to(`user:${receiverId}`)
        .emit('message:new', {
          conversationId: conversation.id,
          message: savedMessage,
        });

      // Cập nhật danh sách hội thoại realtime (reorder + unread count)
      await Promise.all([
        this.emitConversationUpdated(conversation.id, senderId),
        this.emitConversationUpdated(conversation.id, receiverId),
      ]);

      return { success: true, message: savedMessage };
    } catch (error) {
      this.logger.error(`Failed to send message: ${(error as Error).message}`);
      client.emit('message:error', {
        message: 'Failed to send message',
      });
      return { success: false };
    }
  }

  // Đánh dấu tin nhắn đã đọc
  @SubscribeMessage('message:read')
  async handleMarkAsRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const userId = (client.data as SocketPayloadUser).userId;

    if (!userId) {
      return { success: false };
    }

    const parsed = MarkAsReadPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return { success: false };
    }

    const { conversationId } = parsed.data;

    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationId,
        userId,
      );

      await this.conversationService.markAsRead(userId, conversationId);

      const otherUserId =
        conversation.participant1 === userId
          ? conversation.participant2
          : conversation.participant1;

      // Báo cho cả 2 phía để cập nhật trạng thái đã đọc + unread count
      await Promise.all([
        this.emitConversationUpdated(conversation.id, userId),
        this.emitConversationUpdated(conversation.id, otherUserId),
      ]);

      return { success: true };
    } catch (error) {
      this.logger.error(`Failed to mark as read: ${(error as Error).message}`);
      return { success: false };
    }
  }

  // Xóa mềm tin nhắn (chỉ sender của tin nhắn mới được xóa)
  @SubscribeMessage('message:delete')
  async handleDeleteMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const userId = (client.data as SocketPayloadUser).userId;

    if (!userId) {
      return { success: false };
    }

    const parsed = DeleteMessagePayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return { success: false };
    }

    const { conversationId, messageId } = parsed.data;

    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationId,
        userId,
      );

      await this.conversationService.deleteMessage(
        userId,
        conversation.id,
        messageId,
      );

      const otherUserId =
        conversation.participant1 === userId
          ? conversation.participant2
          : conversation.participant1;

      // Báo cho cả 2 phía để xóa tin nhắn khỏi màn hình
      this.server
        .to(`user:${userId}`)
        .to(`user:${otherUserId}`)
        .emit('message:deleted', {
          conversationId: conversation.id,
          messageId,
        });

      // Cập nhật danh sách hội thoại realtime (last message preview)
      await this.emitConversationUpdated(conversation.id, userId);
      await this.emitConversationUpdated(conversation.id, otherUserId);

      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to delete message: ${(error as Error).message}`,
      );
      client.emit('message:error', {
        message: 'Failed to delete message',
      });
      return { success: false };
    }
  }

  // Ẩn/xóa hội thoại về phía user hiện tại (soft delete)
  @SubscribeMessage('conversation:hide')
  async handleHideConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const userId = (client.data as SocketPayloadUser).userId;

    if (!userId) {
      return { success: false };
    }

    const parsed = HideConversationPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return { success: false };
    }

    const { conversationId } = parsed.data;

    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationId,
        userId,
      );

      await this.conversationService.hideConversation(userId, conversation.id);

      // Báo cho chính user để xóa conversation khỏi danh sách ngay lập tức
      this.server.to(`user:${userId}`).emit('conversation:hidden', {
        conversationId: conversation.id,
      });

      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to hide conversation: ${(error as Error).message}`,
      );
      return { success: false };
    }
  }

  // Thông báo trạng thái "đang gõ" cho người còn lại trong hội thoại
  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const senderId = (client.data as SocketPayloadUser).userId;

    if (!senderId) {
      return { success: false };
    }

    const parsed = TypingPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      return { success: false };
    }

    const { conversationId, isTyping } = parsed.data;

    try {
      const conversation = await this.conversationService.ensureParticipant(
        conversationId,
        senderId,
      );

      const receiverId =
        conversation.participant1 === senderId
          ? conversation.participant2
          : conversation.participant1;

      // Chỉ gửi tới người còn lại, không gửi lại chính người đang gõ
      this.server.to(`user:${receiverId}`).emit('typing', {
        conversationId: conversation.id,
        isTyping,
      });

      return { success: true };
    } catch (error) {
      this.logger.warn(
        `Failed to forward typing status: ${(error as Error).message}`,
      );
      return { success: false };
    }
  }

  // Gửi item hội thoại mới nhất tới room của user để cập nhật danh sách realtime
  private async emitConversationUpdated(
    conversationId: number,
    userId: number,
  ) {
    const item = await this.conversationService.getConversationItem(
      conversationId,
      userId,
    );

    if (item) {
      this.server.to(`user:${userId}`).emit('conversation:updated', item);
    }
  }
}
