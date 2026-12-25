/**
 * The models of the AI tools, which run on this device. scripts/copy-engines.mjs puts them in
 * public/models/<version>/, in parts, because browsers don't keep very large files.
 */
export const modelsVersion = '1';

export const models = {
  /** U²-Net for cutting out the subject. Apache-2.0. */
  subject: { file: 'subject.onnx', bytes: 44_173_029, parts: 3 },
  /** The small U²-Net. Apache-2.0. */
  subjectSmall: { file: 'subject-small.onnx', bytes: 4_574_861, parts: 1 },
  /** Real-ESRGAN (realesr-general-x4v3). BSD-3-Clause. See models/README.md. */
  upscale: { file: 'upscale-x4.onnx', bytes: 2_441_596, parts: 1 },
} as const;

export type ModelName = keyof typeof models;

/** Of the package onnxruntime-web, which doesn't let us read it. A test compares them. */
export const engineVersion = '1.31.1';
