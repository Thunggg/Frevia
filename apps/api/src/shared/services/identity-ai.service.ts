import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { envConfig } from '../config/validate-env';
import { fetchAiWithRetry } from './ai-http.util';

const aiDetails = (message: string, path = 'ai') => [{ message, path }];

export const AiServiceUnavailableException = () =>
  new ServiceUnavailableException(
    aiDetails(
      'Identity AI service is unavailable. Please try again later.',
      'ai',
    ),
  );

export const AiServiceTimeoutException = () =>
  new GatewayTimeoutException(
    aiDetails('Identity AI verification timed out. Please try again.', 'ai'),
  );

export const AiServiceFailedException = () =>
  new BadGatewayException(
    aiDetails('Identity AI verification failed. Please try again.', 'ai'),
  );

/** Kết quả của POST /verify/ (AI service) — contract giữ nguyên theo IDVerification. */
export type IdentityAiVerifyResult = {
  status?: string | null;
  rejection_reason?: string | null;
  retake_reason?: string | null;
  multiple_faces?: boolean | null;
  selfie_face_count?: number | null;
  face?: { face_count_selfie?: number | null; face_count_id?: number | null } | null;
  face_match?: { match_score?: number | null; status?: string | null } | null;
  ocr?: { front?: { document_number?: string | null } | null } | null;
  qr?: { fields?: { document_number?: string | null } | null } | null;
  [key: string]: unknown;
};

export type IdentityAiPoseResult = {
  face_found: boolean;
  partial_face?: boolean;
  occluded?: boolean;
  occlusion_reason?: string | null;
  yaw: number | null;
  pitch: number | null;
  roll: number | null;
  blink?: boolean;
  same_person?: boolean;
  identity_score?: number | null;
};

const toBlob = (file: Express.Multer.File) =>
  new Blob([new Uint8Array(file.buffer)], { type: file.mimetype });

/**
 * Client HTTP tới dịch vụ AI xác minh CCCD (IDVerification/ai — FastAPI).
 * Frontend không bao giờ gọi AI trực tiếp; mọi traffic đều đi qua backend này.
 */
@Injectable()
export class IdentityAiService {
  private readonly baseUrl = (
    process.env.FREVIA_LOCAL_AI_SERVICE_URL || envConfig.AI_SERVICE_URL
  ).replace(/\/+$/, '');
  private readonly timeoutMs = envConfig.AI_SERVICE_TIMEOUT_MS;

  private async postForm<T>(
    path: string,
    buildForm: () => FormData,
  ): Promise<T | undefined> {
    let response: Response;
    const url = `${this.baseUrl}${path}`;
    console.log(`[IdentityAiService] POST ${url}`);
    try {
      response = await fetchAiWithRetry(url, () => ({
        method: 'POST',
        body: buildForm(),
        signal: AbortSignal.timeout(this.timeoutMs),
      }));
    } catch (error) {
      console.error(`[IdentityAiService] Request failed to ${url}:`, error);
      if ((error as Error)?.name === 'TimeoutError') {
        throw AiServiceTimeoutException();
      }
      throw AiServiceUnavailableException();
    }

    console.log(
      `[IdentityAiService] Response ${response.status} ${response.statusText}`,
    );
    if (!response.ok) {
      const text = await response.text().catch(() => 'No body');
      console.error(
        `[IdentityAiService] AI service error: ${response.status} ${response.statusText}`,
        text,
      );
      throw AiServiceFailedException();
    }

    let payload: { result?: T } | T | null;
    try {
      payload = (await response.json()) as { result?: T } | T | null;
    } catch {
      throw AiServiceFailedException();
    }

    if (payload && typeof payload === 'object' && 'result' in payload) {
      return (payload as { result?: T }).result;
    }
    return payload as T | undefined;
  }

  /**
   * POST /liveness/pose — chấm 1 khung webcam (dùng trong lúc polling thử thách).
   */
  async livenessPose(
    file: Express.Multer.File,
    reference?: Express.Multer.File,
  ): Promise<IdentityAiPoseResult> {
    const result = await this.postForm<IdentityAiPoseResult>(
      '/liveness/pose',
      () => {
        const form = new FormData();
        form.append('file', toBlob(file), file.originalname || 'frame.jpg');
        if (reference) {
          form.append(
            'reference',
            toBlob(reference),
            reference.originalname || 'reference.jpg',
          );
        }
        return form;
      },
    );
    return {
      face_found: Boolean(result?.face_found),
      partial_face: Boolean(result?.partial_face),
      occluded: Boolean(result?.occluded),
      occlusion_reason:
        typeof result?.occlusion_reason === 'string'
          ? result.occlusion_reason
          : null,
      yaw: typeof result?.yaw === 'number' ? result.yaw : null,
      pitch: typeof result?.pitch === 'number' ? result.pitch : null,
      roll: typeof result?.roll === 'number' ? result.roll : null,
      blink: Boolean(result?.blink),
      same_person: result?.same_person ?? true,
      identity_score:
        typeof result?.identity_score === 'number'
          ? result.identity_score
          : null,
    };
  }

  /**
   * POST /verify/ — pipeline đầy đủ: OCR → QR → chất lượng ảnh → face match →
   * passive + active liveness → tamper → quyết định VERIFIED/REJECTED.
   */
  async verify(input: {
    front: Express.Multer.File;
    back?: Express.Multer.File;
    selfie: Express.Multer.File;
    liveness: Express.Multer.File[];
  }): Promise<IdentityAiVerifyResult> {
    const result = await this.postForm<IdentityAiVerifyResult>(
      '/verify/',
      () => {
        const form = new FormData();
        form.append('front', toBlob(input.front), 'front.jpg');
        if (input.back) form.append('back', toBlob(input.back), 'back.jpg');
        form.append('selfie', toBlob(input.selfie), 'selfie.jpg');
        input.liveness.forEach((frame, index) => {
          form.append('liveness', toBlob(frame), `liveness_${index}.jpg`);
        });
        return form;
      },
    );
    return result ?? {};
  }
}
