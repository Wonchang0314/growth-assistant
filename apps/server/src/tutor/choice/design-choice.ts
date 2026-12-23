import { GRADES } from '@growth-assistant/game-core';
import { z } from 'zod';

const gradedOptionSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .describe('보기. 등급을 짐작하게 하는 말(예: "안전하게", "무작정")을 넣지 않는다'),
  grade: z.enum(GRADES).describe('BEST 최선, NOT_BAD 낫배드(되지만 대가가 큼), WORST 최악. 최선은 여러 개일 수 있다'),
  why: z.string().trim().min(1).max(200).describe('그 등급인 이유. 이 코드에서 얻는 것과 치르는 대가'),
});

/** 등급과 이유가 붙은 보기 목록. 입력을 검증할 때와 jsonb 열을 읽을 때 같이 쓴다. */
export const gradedOptionsSchema = z
  .array(gradedOptionSchema)
  .min(2)
  .max(4)
  .refine((options) => new Set(options.map((o) => o.text)).size === options.length, '보기의 글이 겹친다')
  .refine((options) => options.some((o) => o.grade === 'BEST'), '최선인 보기가 없다')
  .refine((options) => options.some((o) => o.grade !== 'BEST'), '보기가 모두 최선이면 고를 것이 없다');

/** 개발 작업 중 Claude가 만든 설계 선택 문제. */
export const designChoiceSchema = z.object({
  project: z.string().trim().min(1).max(64).describe('작업 중인 저장소 이름'),
  situation: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .describe('지금 코드의 상황. 판단에 필요한 사실만 두세 문장. 네가 고른 답은 드러내지 않는다'),
  question: z.string().trim().min(1).max(150).describe('무엇을 정할지 묻는 한 문장'),
  options: gradedOptionsSchema.describe('보기 2~4개. 길이와 꼼꼼함을 비슷하게 쓴다. 순서는 서버가 섞는다'),
  point: z.string().trim().min(1).max(200).describe('고른 뒤 보여 줄 핵심 한 문장. 다른 코드에도 쓸 수 있는 원칙'),
});

export type DesignChoiceDraft = z.output<typeof designChoiceSchema>;
