import type { FixedSolarDataModel, VariableSolarDataModel } from "./pucslTypes";

export type { BillCycleOption, Province, Division } from "./pucslTypes";

// Report 244 journal totals of the previous bill cycle. Report 257 does not return them.
export interface JournalCreditDebit {
  CreditAmount?: number;
  DebitAmount?: number;
}

export interface FixedSolarTestingModel extends FixedSolarDataModel, JournalCreditDebit {
  BillCycle: string;
}

export interface VariableSolarTestingModel extends VariableSolarDataModel, JournalCreditDebit {
  BillCycle: string;
}
