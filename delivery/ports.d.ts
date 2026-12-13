/** PaymentGo 适配提案。只描述演练希望接收的信息，不代表真实平台的 API。 */
export type Snapshot = {
  digest: string;
  capturedAt: string;
  localRevision: number;
  objectVersion?: string;
};
export type Source =
  | {
      type: "wise.prd";
      ticket: string;
      kind: "RR" | "SR";
      snapshot: Snapshot;
      heading: string;
    }
  | {
      type: "wise.design";
      ticket: string;
      kind: "AR" | "SR";
      slot: "design";
      baselineTitle: string;
      snapshot: Snapshot;
    }
  | { type: "dts"; ticket: string; snapshot: Snapshot }
  | { type: "wiki" | "3ms"; documentRef: string; snapshot: Snapshot }
  | {
      type: "dbox";
      folderOid: string;
      docOid: string;
      pathLabel?: string;
      snapshot: Snapshot;
    }
  | {
      type: "git.story";
      feature: string;
      repo: string;
      path: string;
      commit: string;
      anchor?: string;
    }
  | { type: "test.plan"; path: string; commit: string }
  | {
      type: "cases.xlsx";
      snapshot: Snapshot;
      worksheet: string;
      requirementNo: string;
      caseNo: string;
    }
  | { type: "review.xmind"; snapshot: Snapshot; topicPath: string[] };
export type ReadResult<T> =
  | { state: "read"; value: T }
  | {
      state: "unknown";
      reason:
        | "offline"
        | "unavailable"
        | "not-authorized"
        | "ambiguous"
        | "missing"
        | "template-mismatch";
      lastGood?: Snapshot;
    };
export type Scope = {
  workspaceId: string;
  iteration: string;
  requirement: string;
  acceptance: string;
  revision: number;
};
export type Role = "pm" | "se" | "ark" | "java" | "qa";
export type Assignment = {
  role: Role;
  responsibleMemberRef: string;
  substituteRef?: string;
};
export type Story = {
  source: Extract<Source, { type: "git.story" }>;
  scope: Scope;
  side: "ark" | "java";
  designDigest: string;
  buildRef?: string;
};
export type CaseRef = {
  caseDigest: string;
  source: Extract<Source, { type: "cases.xlsx" }>;
  suite: "appTest" | "apiTest" | "mgmt";
  scope: Scope;
};
/** 公司侧做归一化。自定义关联字段不代表云龙原始响应结构。 */
export type Assertion = {
  property: string;
  comparison: string;
  value: string | number | boolean | null;
};
export type Definition = {
  aw_instance: readonly Record<string, unknown>[];
  check_point_list: readonly Assertion[];
};
export type TargetCase = {
  caseNo: string;
  tcId: string;
  number: string;
} & Definition;
export type ReadbackReport = {
  id: string;
  buildRef: string;
  revision: number;
  identitySource: "v3";
  definitionSource: "v1";
  cases: readonly ({ caseNo: string; nodes: number } & Partial<TargetCase>)[];
};
export type RunReport = {
  taskId?: string;
  taskStatus?: "running" | "completed" | "unknown";
  buildRef: string;
  revision: number;
  readbackRef?: string;
  caseResults: readonly {
    caseNo: string;
    tcId?: string;
    number?: string;
    result?: number | string;
    failureCause?: string | readonly string[] | null;
    logs?: readonly string[] | string;
    executed?: Partial<Definition>;
    actual?: string;
  }[];
};
/** De-identified capture supplied by a case adapter, never a raw screenshot or log. */
export type TrackingChannel = "OPERATION" | "MAINTENANCE" | "H5";
export type TrackingKey = {
  step: string;
  page: string;
  module: string;
  object: string;
  slot: string;
};
export type TrackingInput = {
  rules: readonly {
    channel: TrackingChannel;
    action: string;
    module: string;
    event: string;
    min_ratio?: number;
    min_ms?: number;
    params?: Record<string, unknown>;
    required?: string[];
  }[];
  facts: readonly (TrackingKey & {
    action: string;
    ratio?: number;
    continuous_ms?: number;
    params?: Record<string, unknown>;
  })[];
  reports: readonly (Pick<TrackingKey, "step" | "page" | "module"> & {
    channel: TrackingChannel;
    event: string;
    params?: Record<string, unknown>;
  } & (
      | Pick<TrackingKey, "object" | "slot">
      | {
          instances: readonly (Pick<TrackingKey, "object" | "slot"> & {
            params?: Record<string, unknown>;
          })[];
        }
    ))[];
  sources: Partial<
    Record<
      TrackingChannel,
      | "fixture"
      | "ha_verified"
      | "cloud_verified"
      | "hilog"
      | "partial"
      | "unavailable"
    >
  >;
};
export type TrackingRequest = {
  traceId: string;
  caseNo: string;
  revision: number;
  arkBuild: string;
  ruleRef: string;
  runRef: string;
  input: TrackingInput;
};
export type TrackingRecord = {
  traceId: string;
  caseNo: string;
  label: string;
  variant: string;
  revision: number;
  arkBuild: string;
  engine: string;
  data: {
    verdict: "PASS" | "FAIL" | "UNVERIFIED";
    matched: number;
    expected: number;
    physical_reports: number;
    logical_reports: number;
    match_percent: number | null;
    missing: number;
    duplicate: number;
    unexpected: number;
    invalid_params: number;
  };
  simulation: true;
  deviceContacted: false;
  automationAccepted: false;
};
export type AppEvidence = {
  taskReport: string | null;
  screenshotEvidence: string | null;
  deviceLogEvidence: string | null;
};
export type Evidence = {
  scope: Scope;
  sourceMode: "sample" | "company";
  environmentRef: string;
  designDigest: string;
  revision: number;
  buildRef: string | null;
  targets: readonly TargetCase[];
  pushAndContent: ReadbackReport | null;
  execution: RunReport | null;
  tracking: {
    mode: "fixture";
    records: readonly TrackingRecord[];
    automationAccepted: false;
  };
  app: {
    buildRef: string | null;
    slots: AppEvidence;
    status: "判据待确认";
    simulationRef: string | null;
  };
};
export type DecisionRequest = {
  decisionId: string;
  scope: Scope;
  expectedSnapshotDigest: string;
  recipientRef: string;
  expiresAt: string;
  options: readonly string[];
  summary: string;
};
/** Only the trusted company-side adapter may populate actorRef. Never take it from a UI role switch. */
export type VerifiedDecision = {
  upstreamEventId: string;
  actorRef: string;
  decisionId: string;
  choice: string;
  receivedAt: string;
};
export type Receipt = {
  receiptRef: string;
  result: "applied" | "duplicate" | "stale" | "unknown" | "out-of-scope";
  reason?: string;
};
export interface ReviewPorts {
  readPrd(
    ticket: string,
    kind: "RR" | "SR",
  ): Promise<ReadResult<Extract<Source, { type: "wise.prd" }>>>;
  readDesign(
    ticket: string,
    kind: "AR" | "SR",
  ): Promise<ReadResult<Extract<Source, { type: "wise.design" }>>>;
  listStories(scope: Scope): Promise<ReadResult<readonly Story[]>>;
  listCases(scope: Scope): Promise<ReadResult<readonly CaseRef[]>>;
  evidence(scope: Scope): Promise<ReadResult<readonly Evidence[]>>;
  acceptDecision(verified: VerifiedDecision): Promise<Receipt>;
}
/** No portal writes, baseline changes, message send or production release are exposed here. */
export type Intervention = {
  scope: Scope;
  targetSessionRef: string;
  expectedStep: number;
  instruction: "pause" | "resume" | "takeover" | "append-approved-input";
  inputRef?: string;
};
