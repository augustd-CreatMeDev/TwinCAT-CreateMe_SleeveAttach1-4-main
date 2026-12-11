// ─── Shared TypeScript types ──────────────────────────────────────────────────
// These mirror the PLC data structures broadcast via WebSocket.
export type UserRole = 'operator' | 'engineer';

export interface HeaterData {
  bEnable?:           boolean;
  eOpMode?:           number;   // 0=AUTO 1=MANUAL
  eState?:            number;   // 0=DISABLED 1=STANDBY 2=HEATING 3=AT_SETPOINT 4=FAULT
  rSetpoint?:         number;
  rActualTemp?:       number;
  rDeadband?:         number;
  bFault?:            boolean;
  bFault_NotHeating?: boolean;
  bFault_OverTemp?:   boolean;
  bFault_UnderTemp?:  boolean;
  bOut_Heater?:       boolean;  // energized output — drives indicator LED
  bHMI_HeaterOn?:     boolean;  // manual on command from HMI
  rDutyCycle?:        number;   // 0–100 % on-time over duty period
}

export interface AreaData {
  bAreaAutoMode?:    boolean;
  bAreaManualMode?:  boolean;
  bAreaEnable?:      boolean;
  bAreaReady?:            boolean;
  bAreaFault?:            boolean;
  bAreaHomed?:            boolean;
  bIsHoming?:             boolean;
  bRightClampHomed?:      boolean;
  bRightClampHomeFault?:  boolean;
  nRightClampHomeState?:  number;   // FB_ClampHome state: 0 idle, 10 approach, 20 stop, 30 calibrate, 35 verify, 40 offset, 50 done, 90 fault
  bLeftClampHomed?:       boolean;
  bLeftClampHomeFault?:   boolean;
  nLeftClampHomeState?:   number;
  bSafetyDoorOpen?:       boolean;
  bCycleRunning?:         boolean;   // TRUE while a production cycle is active
  bCycleComplete?:   boolean;   // TRUE after a cycle completes
  bCycleAborted?:    boolean;   // TRUE while SM is in ABORT state
  bCmdAbortProcess?: boolean;   // TRUE while abort command is pending
  nCurrentStep?:     number;    // Process SM state step number
  bClampSizeMissing?: boolean;  // Active recipe size has no row in the clamp table
  bClamp_HMI_Clamp?:  boolean;  // Manual clamp command
  bClamp_HMI_Return?: boolean;  // Manual unclamp (return to 0 mm) command
  bIO_Alive?:        boolean;   // Remote IO terminal alive (GVL_IO.nA1_IO_State)
}

export interface SystemData {
  bAutoMode?:   boolean;
  bManualMode?: boolean;
}

export interface MotorData {
  bEnable?:          boolean;
  eOpMode?:          number;   // 0=AUTO 1=MANUAL
  eMotorType?:       number;   // 0=ON_OFF 1=SERVO
  eState?:           number;   // 0=DISABLED 1=STANDBY 2=RUNNING 3=STEPPING 4=STOPPING 5=FAULT 6=POSITIONING 7=HOMING
  bFault?:              boolean;
  bFault_FailRun?:      boolean;   // Motor did not reach RUNNING within timeout
  bFault_DriveError?:   boolean;   // SERVO: MC drive error
  nDriveErrorId?:       number;    // SERVO: first MC error ID (0 = none)
  bAxisPowered?:        boolean;   // SERVO: drive enabled
  rUnitsPerRev?:        number;    // > 0 = rotary axis (position in degrees); 0 = linear axis (position in mm)
  rActualPosition?:  number;   // SERVO: current position (degrees / mm)
  rActualVelocity?:  number;   // SERVO: current velocity (degrees/s or mm/s)
  rStepIncrement?:   number;   // SERVO: step size (degrees / mm)
  rActualTorque?:    number;   // SERVO: actual torque from the drive (drive units)
  rOut_Speed?:       number;   // ON_OFF on a VFD: speed command (%)
  rActualSpeed?:     number;   // ON_OFF on a VFD: speed feedback (%)
  rHMI_Speed?:       number;   // ON_OFF on a VFD: manual speed command (%)
  rOut_FreqHz?:      number;   // VFD: frequency command (Hz, 0-60)
  rActualFreqHz?:    number;   // VFD: frequency feedback (Hz, 0-60)
  rManualFeedrate?:  number;   // SERVO: manual jog / step / move speed (units/s)
  bHMI_Run?:         boolean;
  bHMI_JogPos?:      boolean;
  bHMI_JogNeg?:      boolean;
  bHMI_StepPos?:     boolean;
  bHMI_StepNeg?:     boolean;
}

export interface RecipeEdit {
  sName?:            string;
  sSize?:            string;
  sMaterial?:        string;
  sColor?:           string;
  rMandrilLoadHeat?: number;   // Mandril Loading heat setpoint  [°C]
  rMandrilBondHeat?: number;   // Mandril Bonding heat setpoint  [°C]
  rLeftClampHeat?:   number;   // Left Clamp heat setpoint       [°C]
  rRightClampHeat?:  number;   // Right Clamp heat setpoint      [°C]
  rPressTime?:          number;   // Press time                     [s]
  rMandrilSpindleSpeed?: number;   // Mandril spindle speed          [RPM]
  rMandrilIndexDegrees?: number;   // Mandril index rotation         [deg]
  rShirtDiscSpeed?:        number;   // Shirt disc speed             [RPM]
  rShirtDiscIndexDegrees?: number;   // Shirt disc index rotation    [deg]
  rPressureSetpoint?:      number;   // Press pressure setpoint
  rVacuumLoadingPct?:      number;   // Vacuum speed while loading (door open)  [%]
  rVacuumAutoPct?:         number;   // Vacuum speed in AUTO (door closed)      [%]
}

export interface RecipeState {
  nSelectedRecipe:   number;
  nRecipeCount:      number;
  bRecipeDirty:      boolean;
  nActiveRecipe:     number;
  sActiveRecipeName: string;
  edit:              RecipeEdit;
  names:             string[];
}

export interface PlcUpdate {
  heaters:  Record<string, HeaterData>;
  motors:   Record<string, MotorData>;
  areas:    Record<string, AreaData>;
  system:   SystemData;
  alarms:   Record<string, boolean>;
  recipeA1: RecipeState;
  clamp:    ClampData;
  online:   boolean;
}

// FB_ClampServo status (E: 0=HOME 10=RAPID 20=SLOW 30=AT_PRESSURE 40/50=RETURN 90=FAULT)
export interface ClampServoStatus {
  nState?:            number;
  bAtHome?:           boolean;
  bAtPressure?:       boolean;
  bBusy?:             boolean;
  bFault_OverTravel?: boolean;
}

export interface ClampTableRow {
  sSize?:          string;
  rRightApproach?: number;   // mm from home
  rLeftApproach?:  number;   // mm from home
}

export interface ClampSettings {
  rRapidSpeed?:        number;   // mm/s
  rSlowSpeed?:         number;   // mm/s
  rMaxTravel?:         number;   // mm
  rTorquePerPressure?: number;   // drive torque units per pressure-setpoint unit
  rManualApproachMm?:  number;   // mm
  rPosTolerance?:      number;   // mm
  rHomeSpeed?:         number;   // mm/s — torque-homing approach speed (sign = direction)
  rHomeTorque?:        number;   // drive torque units — hard-stop detection threshold
  rHomeOffset_Right?:  number;   // mm — right clamp back-off from its stop to zero
  rHomeOffset_Left?:   number;   // mm — left clamp back-off from its stop to zero
}

export interface ClampData {
  settings: ClampSettings;
  table:    ClampTableRow[];
  right:    ClampServoStatus;
  left:     ClampServoStatus;
}
