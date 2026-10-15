// 体脂率估算

/** 美国海军公式（软尺围度法）：男 = 身高、颈围、腰围；女再加臀围。单位 cm */
export function navyBodyFat(sex: string, height: number | null, neck?: number | null, waist?: number | null, hip?: number | null): number | null {
  if (!height || !neck || !waist) return null;
  if (sex === '男') return waist > neck ? 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450 : null;
  return hip && waist + hip > neck ? 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(height)) - 450 : null;
}

/** Deurenberg 公式（BMI 估算）：按 BMI、年龄、性别推算 */
export function bmiBodyFat(sex: string, height: number | null, weight: number | null, age: number | null): number | null {
  return !height || !weight || !age ? null : 1.2 * (weight / (height / 100) ** 2) + 0.23 * age - 10.8 * (sex === '男' ? 1 : 0) - 5.4;
}

/** 体脂率区间（按性别）：偏低 / 健康范围 / 偏高 / 过高 */
export function bodyFatCategory(sex: string, v: number): string {
  const lim = sex === '男' ? [10, 20, 25] : [18, 28, 33];
  return v < lim[0] ? '偏低' : v < lim[1] ? '健康范围' : v < lim[2] ? '偏高' : '过高';
}
