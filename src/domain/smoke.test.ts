import { describe, it, expect } from 'vitest'

function addBudget(base: number, extra: number): number {
  return base + extra
}

describe('環境冒煙測試（Smoke Test）', () => {
  it('能正確加總兩個預算數字', () => {
    expect(addBudget(5000, 1500)).toBe(6500)
  })
})