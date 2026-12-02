export const queryKeys = {
  auth: {
    login: "auth-login",
    logout: "auth-logout",
    me: "auth-me",
  },

  annualInspectionPlans: {
    report: "annual-inspection-plans-report",
    all: "annual-inspection-plans-all",
  },
  locomotiveModels: {
    list: "locomotive-models-list",
  },

  users: {
    all: "users-all",
    detail: (id: string) => `users-detail-${id}`,
    statistics: "users-statistics",
  },
  organizations: {
    list: "organizations-list",
  },

  monitoring: {
    get: "monitroing",
  },

  classificators: {
    list: "classificators-list",
    create: "create-classificator",
    edit: "edit-classificator",
    delete: "delete-classificator",
    detail: (id: string) => `classificator-detail-${id}`,
  },
  departments: {
    list: "departments",
    create: "create-department",
    edit: "edit-department",
    delete: "delete-department",
  },
  bulletins: {
    list: "bulletins",
    create: "create-bulletin",
    edit: "edit-bulletin",
    delete: "delete-bulletin",
    detail: (id: string) => `bulletin-detail-${id}`,
    createRow: "create-bulletin-row",
    updateRow: "update-bulletin-row",
    deleteRow: "delete-bulletin-row",
    deleteFile: "delete-bulletin-file",
  },
  logs: {
    list: "logs-list",
  },
  purchase: {
    choices: "purchase-choices",
    contracts: "purchase-contracts",
    summary: "purchase-summary",
  },
  orders: {
    all: "orders-all",
    create: "orders-create",
    delete: "delete-order",
    edit: "edit-order",
    confirm: "confirm-order",
  },
  locomotives: {
    list: "locomotives-list",
    models: {
      list: "locomotive-models-list",
    },
    detail: (id: string | number) => `locomotives-detail-${id}`,
    fullDetail: (id: string | number) => `locomotives-full-detail-${id}`,
  },
  inspectionTypes: {
    list: "inspection-types-list",
  },
  revisionJournal: {
    all: "revision-journal-all",
    create: "revision-journal-create",
    update: "revision-journal-update",
    delete: "revision-journal-delete",
  },
  pantograph: {
    all: "pantograph-all",
    create: "pantograph-create",
    update: "pantograph-update",
    delete: "pantograph-delete",
  },
  defectiveWorks: {
    all: "defective-works-all",
    create: "defective-works-create",
    update: "defective-works-update",
    delete: "defective-works-delete",
    bulkCreate: "defective-works-bulk-create",
    remarkGroups: "revision-remark-groups",
    journalGroups: "revision-journal-groups",
    echRemarkGroups: "ech-remark-groups",
    echOrganizations: "ech-organizations",
    echJournal: "ech-revision-journal",
  },
  delays: {
    all: "delays-all",
    detail: (id: string | number) => `delays-detail-${id}`,
    create: "delays-create",
    update: "delays-update",
    delete: "delays-delete",
    bulkCreate: "delays-bulk-create",
    accept: "delays-accept",
    uploadProtocol: "delays-upload-protocol",
    classify: "delays-classify",
    unclassify: "delays-unclassify",
    reports: "delays-reports",
    depotReasonReports: "delays-depot-reason-reports",
    paymentReport: "delays-payment-report",
    paymentReportDetails: "delays-payment-report-details",
  },
  culprits: {
    all: "culprits-all",
    detail: (id: string | number) => `culprits-detail-${id}`,
    create: "culprits-create",
    update: "culprits-update",
    delete: "culprits-delete",
  },
  recovery: {
    all: "recovery-delays-all",
    detail: (id: string | number) => `recovery-delays-detail-${id}`,
    payrollConfirm: "recovery-payroll-confirm",
    recover: "recovery-recover",
  },
  tu152: {
    all: "tu152-all",
    locomotives: "tu152-locomotives",
    locomotiveModels: "tu152-locomotive-models",
    update: "tu152-update",
  },
  components: {
    list: "components-list",
  },
  bandages: {
    list: "bandages-list",
  },
  componentRegistry: {
    all: "component-registry-all",
    create: "component-registry-create",
    update: "component-registry-update",
    delete: "component-registry-delete",
    groupOverview: "component-registry-group-overview",
    byGroupDetails: "component-registry-by-group-details",
  },
  locomotivePassportInspections: {
    all: "locomotive-passport-inspections-all",
    create: "locomotive-passport-inspections-create",
    update: "locomotive-passport-inspections-update",
    delete: "locomotive-passport-inspections-delete",
  },
  locomotiveReplacementOils: {
    all: "locomotive-replacement-oils-all",
    create: "locomotive-replacement-oils-create",
    update: "locomotive-replacement-oils-update",
    delete: "locomotive-replacement-oils-delete",
  },
  inspections: {
    list: "inspections-list",
    update: (id: number) => `inspections-update-${id}`,
  },
  locomotiveMileageReport: {
    get: "locomotive-mileage-report",
  },
  txk13Report: {
    get: "txk13-report",
  },
  reserve: {
    list: "reserve-list",
  },
  maneuverJournal: {
    list: (params?: any) => ["maneuver-journal-list", params],
  },
  tu137: {
    all: "tu137-all",
  },
  locomotiveMileageBaselines: {
    list: "locomotive-mileage-baselines-list",
  },
  tu152Journal: {
    all: "tu152-journal-all",
    create: "tu152-journal-create",
    update: "tu152-journal-update",
    delete: "tu152-journal-delete",
  },
  statistics: {
    mpr: "statistics-mpr",
    revision: "statistics-revision",
    pantograph: "statistics-pantograph",
  },
  reports: {
    categorized: "reports-categorized-locomotives",
    inspectionTypes: "reports-inspection-type-locomotives",
    txk2InspectionTypes: "reports-txk2-inspection-type-locomotives",
    delayed: "reports-delayed-locomotives",
    reserved: "reports-reserved-locomotives",
  },
  branches: {
    list: "branches-list",
  },
  reportInspections: {
    list: "report-inspections-list",
    report: "report-inspections-report",
    countStats: "report-inspection-count-stats",
  },
  txk2Report: {
    get: "txk2-report",
  },
  locomotiveGpsReport: {
    get: "locomotive-gps-report",
  },
  delayedRepairDurationReport: {
    get: "delayed-repair-duration-report",
  },
  delayedInspectionsReport: {
    get: "delayed-inspections-report",
  },
} as const;
