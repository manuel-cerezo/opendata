import { describe, expect, it } from "vitest";
import { donutOption, type ChartTheme } from "./options";

const theme = {
  series: { 1: "s1", 2: "s2", 3: "s3", 4: "s4", 5: "s5", 6: "s6", 7: "s7", 8: "s8" },
  other: "otros",
} as ChartTheme;

const slices = (values: number[]) => {
  const option = donutOption(values.map((value, i) => ({ key: `k${i}`, label: `Sector ${i}`, value })), theme);
  return (option.series as { data: { name: string; value: number; itemStyle: { color: string } }[] }[])[0].data;
};

describe("donutOption", () => {
  it("gives Savia's eight series to the biggest slices and merges the rest into «Otros»", () => {
    const data = slices([20, 18, 16, 14, 12, 10, 8, 6, 4, 2]);
    expect(data.map((d) => d.itemStyle.color)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "otros"]);
    expect(data.at(-1)).toMatchObject({ name: "Otros", value: 6 });
  });

  it("merges the slices below 1 % and shows no «Otros» without them", () => {
    expect(slices([600, 397, 3]).map((d) => d.name)).toEqual(["Sector 0", "Sector 1", "Otros"]);
    expect(slices([60, 40]).map((d) => d.name)).toEqual(["Sector 0", "Sector 1"]);
  });
});
