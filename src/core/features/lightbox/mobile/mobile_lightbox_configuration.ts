import { LightboxConfiguration } from "@/core/features/lightbox/lightbox";

export const MOBILE_LIGHTBOX_CONFIGURATION: LightboxConfiguration = {
  retentionCapacity: 5,
  stageConfiguration: {
    imageCapacity: 5,
    imageByteLimit: 80 * 1_024 * 1_024,
    gifCapacity: 2,
    videoCapacity: 2
  }
};
