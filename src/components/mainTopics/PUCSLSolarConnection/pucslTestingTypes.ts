import type { FixedSolarDataModel, VariableSolarDataModel } from "./pucslTypes";

export type { BillCycleOption, Province, Division } from "./pucslTypes";

export interface FixedSolarTestingModel extends FixedSolarDataModel {
  BillCycle: string;
}

export interface VariableSolarTestingModel extends VariableSolarDataModel {
  BillCycle: string;
}
