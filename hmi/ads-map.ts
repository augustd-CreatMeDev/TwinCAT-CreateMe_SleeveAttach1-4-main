// ─── ADS Symbol Map ──────────────────────────────────────────────────────────
// Single source of truth for ALL ADS symbols and connection settings.
// Edit this file to add motors, recipe fields, or change PLC settings.
// The server imports everything from here — no ADS paths live in server.ts.

// ── PLC connection ───────────────────────────────────────────────────────────
// The TwinCAT 3 runtime (XAR) runs on THIS PC, PLC port 851.
// The HMI talks to the local TwinCAT AMS router (127.0.0.1:48898, TcSysSrv service) which assigns the
// client its own NetId/port automatically and resolves 'localhost' to this PC's AmsNetId. Nothing here
// depends on the PC's IP address, so no route entries are needed and IP changes don't break it.
// To target a remote IPC instead, set PLC_AMS_NET_ID (plus PLC_ROUTER_ADDRESS / PLC_LOCAL_AMS_NET_ID
// if a route/fixed local NetId is required).
const routerAddress = process.env.PLC_ROUTER_ADDRESS;

export const ADS_TARGET = {
  amsNetId:      process.env.PLC_AMS_NET_ID ?? 'localhost',
  port:          Number(process.env.PLC_ADS_PORT ?? 851),
  routerAddress: routerAddress as string | undefined,
  localAmsNetId: process.env.PLC_LOCAL_AMS_NET_ID as string | undefined,
  localAdsPort:  process.env.PLC_LOCAL_ADS_PORT ? Number(process.env.PLC_LOCAL_ADS_PORT) : undefined,
};

export const SERVER_PORT           = Number(process.env.PORT ?? 3000);
// Loopback only — the HMI browser runs on the PLC machine. Set HOST=0.0.0.0 to expose it on the network.
export const SERVER_HOST           = process.env.HOST ?? '127.0.0.1';
export const SUBSCRIPTION_CYCLE_MS = 100; // ADS subscription poll rate (ms)

// ── Recipe GVL ───────────────────────────────────────────────────────────────
export const RECIPE_GVL = 'GVL_Recipe';

// Top-level scalars of the recipe bank.
export const RECIPE_SCALARS = [
  'nSelectedRecipe_A1', 'nRecipeCount_A1', 'bRecipeDirty_A1',
  'nActiveRecipe_A1', 'sActiveRecipeName_A1',
] as const;

// Fields of stEditRecipe_A1 subscribed individually.
export const RECIPE_EDIT_FIELDS = [
  'sName', 'sSize', 'sMaterial', 'sColor',
  'rMandrilLoadHeat', 'rMandrilBondHeat',
  'rLeftClampHeat', 'rRightClampHeat', 'rPressTime',
  'rMandrilSpindleSpeed', 'rMandrilIndexDegrees',
  'rShirtDiscSpeed', 'rShirtDiscIndexDegrees',
  'rPressureSetpoint',
  'rVacuumLoadingPct', 'rVacuumAutoPct',
] as const;

// Number of recipe slots.
export const RECIPE_SLOT_COUNT = 10;

// ── Clamp geometry table, motion settings and sequencers ──────────────────────
export const CLAMP_GVL         = 'GVL_Clamp';
export const CLAMP_TABLE_SLOTS = 10;
export const CLAMP_TABLE_FIELDS = ['sSize', 'rRightApproach', 'rLeftApproach'] as const;
export const CLAMP_SETTINGS = [
  'rRapidSpeed', 'rSlowSpeed', 'rMaxTravel',
  'rTorquePerPressure', 'rManualApproachMm', 'rPosTolerance',
  'rHomeSpeed', 'rHomeTorque', 'rHomeOffset_Right', 'rHomeOffset_Left',
] as const;

export const CLAMP_SERVOS = [
  { id: 'right', symBase: 'GVL_Area1.fbClamp_Right' },
  { id: 'left',  symBase: 'GVL_Area1.fbClamp_Left'  },
] as const;

// Symbols subscribed from each FB_ClampServo instance.
export const CLAMP_SERVO_SYMBOLS = [
  'bActive', 'bAtHome', 'bAtPressure', 'bBusy', 'bFault_OverTravel', 'nState',
] as const;

// ── Heater instances ──────────────────────────────────────────────────────────
export interface HeaterDef {
  id:      string;
  label:   string;
  symBase: string;
}

export const AREA_HEATERS: Record<string, HeaterDef[]> = {
  Area1: [
    { id: 'A1_HtrMandril',    label: 'Mandril Heater',     symBase: 'GVL_Area1.fbHtr_Mandril'    },
    { id: 'A1_HtrLeftClamp',  label: 'Left Clamp Heater',  symBase: 'GVL_Area1.fbHtr_LeftClamp'  },
    { id: 'A1_HtrRightClamp', label: 'Right Clamp Heater', symBase: 'GVL_Area1.fbHtr_RightClamp' },
  ],
};

// Symbols subscribed from every FB_Heater instance.
export const HEATER_SYMBOLS = [
  'bEnable', 'eOpMode', 'eState',
  'rSetpoint', 'rActualTemp', 'rDeadband',
  'bFault', 'bFault_NotHeating', 'bFault_OverTemp', 'bFault_UnderTemp',
  'bOut_Heater', 'bHMI_HeaterOn',
  'rDutyCycle',     // 0.0–100.0 % on-time over one duty period
] as const;

// ── Motor instances (FB_Motor) ────────────────────────────────────────────────
// HMI write-var naming standard (derived in MotorCard from the fbMtr_X name):
//   eMtr_X_OpMode, bMtr_X_Enable, rMtr_X_StepDeg,
//   bMtr_X_HMI_JogPos/JogNeg/StepPos/StepNeg/MoveAbs, rMtr_X_HMI_TargetPos, bMtr_X_HMI_Run
export interface MotorDef {
  id:      string;
  label:   string;
  symBase: string;
}

export const AREA_MOTORS: Record<string, MotorDef[]> = {
  Area1: [
    { id: 'A1_MtrMandrilSpindle', label: 'Mandril Spindle', symBase: 'GVL_Area1.fbMtr_MandrilSpindle' },
    { id: 'A1_MtrShirtDisc',      label: 'Shirt Disc',      symBase: 'GVL_Area1.fbMtr_ShirtDisc'      },
    { id: 'A1_MtrLeftClamp',      label: 'Left Clamp',      symBase: 'GVL_Area1.fbMtr_LeftClamp'      },
    { id: 'A1_MtrRightClamp',     label: 'Right Clamp',     symBase: 'GVL_Area1.fbMtr_RightClamp'     },
    { id: 'A1_MtrVacuum',         label: 'Vacuum Motor',    symBase: 'GVL_Area1.fbMtr_Vacuum'         },
  ],
};

export const MOTOR_SYMBOLS = [
  'bEnable', 'eOpMode', 'eMotorType', 'eState',
  'bFault', 'bFault_FailRun', 'bFault_DriveError', 'nDriveErrorId',
  'bAxisPowered', 'rUnitsPerRev',
  'rActualPosition', 'rActualVelocity', 'rActualTorque', 'rStepIncrement', 'rManualFeedrate',
  'bHMI_Run', 'bHMI_JogPos', 'bHMI_JogNeg', 'bHMI_StepPos', 'bHMI_StepNeg',
  'rOut_Speed', 'rActualSpeed', 'rHMI_Speed',   // ON_OFF motors on a VFD: speed command / feedback / manual command (%)
  'rOut_FreqHz', 'rActualFreqHz',               // VFD: frequency command / feedback (Hz, 0-rVfdMaxHz)
] as const;

// ── Remote IO terminal health (EtherCAT slave state word) ─────────────────────
// Maps area ID → GVL_IO symbol containing the slave state word.
// Lower nibble 0x8 = slave in OP state = IO alive.
export const AREA_IO_ALIVE: Record<string, string> = {
  Area1: 'GVL_IO.nA1_IO_State',
};

// ── Area GVL status / mode ────────────────────────────────────────────────────
export interface AreaDef { id: string; gvl: string; label: string; }

export const AREAS: AreaDef[] = [
  { id: 'Area1', gvl: 'GVL_Area1', label: 'Sleeve Attach 1.4' },
];

export const AREA_STATUS_SYMBOLS = [
  'bAreaAutoMode', 'bAreaManualMode', 'bAreaEnable',
  'bAreaReady', 'bAreaFault', 'bAreaHomed', 'bIsHoming',
  'bRightClampHomed', 'bRightClampHomeFault', 'nRightClampHomeState',
  'bLeftClampHomed', 'bLeftClampHomeFault', 'nLeftClampHomeState',
  'bSafetyDoorOpen',
  'bCycleRunning', 'bCycleComplete', 'bCycleAborted', 'bCmdAbortProcess',
  'nCurrentStep',
] as const;

// ── System GVL ────────────────────────────────────────────────────────────────
export const SYSTEM_GVL = 'GVL_System';
export const SYSTEM_STATUS_SYMBOLS = ['bAutoMode', 'bManualMode'] as const;

// ── Alarm GVL ─────────────────────────────────────────────────────────────────
export const ALARMS_GVL = 'GVL_Alarms';
export const ALARM_SYMBOLS = [
  'Alarm_0001', 'Alarm_0002', 'Alarm_0003', 'Alarm_0005',
  'Alarm_1000',                               // E-Stop
  'Alarm_1010',                               // Safety Door
  'Alarm_1100', 'Alarm_1101', 'Alarm_1102',   // Mandril Heater
  'Alarm_1103', 'Alarm_1104', 'Alarm_1105',   // Left Clamp Heater
  'Alarm_1106', 'Alarm_1107', 'Alarm_1108',   // Right Clamp Heater
  'Alarm_1150', 'Alarm_1151', 'Alarm_1152',   // Mandril Spindle, Vacuum, Shirt Disc
  'Alarm_1153', 'Alarm_1154',                 // Right Clamp, Left Clamp
  'Alarm_1200',                               // Inactivity
] as const;
