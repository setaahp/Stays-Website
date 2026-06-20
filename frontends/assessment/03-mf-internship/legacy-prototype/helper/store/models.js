/**
 * Model definitions for the store
 * Each model represents a data slice with its type and default value
 */
const storeModels = [
  {
    name: 'test', type: 'list', store: 'remote', remoteGateway: {
      fetch: {id: 'ds/medu-internship/test'},
      create: '',
      update: '',
      delete: ''
    }, data: { userId: null, role: null, provincePath: null, regionPath: null }
  },
  {
    name: "currentUser",
    type: "detail",
    store: "local",
    _data: null
  },
  {
    name: "userRole",
    type: "detail",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/auth/user-role" }
    },
    _data: null
  },
  {
    name: "toasts",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "actionFeedback",
    type: "detail",
    store: "local",
    _data: null
  },
  {
    name: "activeRoute",
    type: "detail",
    store: "local",
    _data: ''
  },
  {
    name: "users",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/auth/users" }
    },
    _data: SEED_USERS
  },
  {
    name: "locations",
    type: "list",
    store: "local",
    _data: SEED_LOCATIONS
  },
  {
    name: "classes",
    type: "list",
    store: "local",
    _data: SEED_CLASSES
  },
  {
    name: "courses",
    type: "list",
    store: "local",
    _data: SEED_COURSES
  },
  {
    name: "reports",
    type: "list",
    store: "local",
    _data: SEED_REPORTS
  },
  {
    name: "scores",
    type: "list",
    store: "local",
    _data: SEED_SCORES
  },
  {
    name: "centers",
    type: "list",
    store: "local",
    _data: SEED_CENTERS
  },
  {
    name: "internshipPlaces",
    type: "list",
    store: "local",
    _data: SEED_INTERNSHIP_PLACES
  },
  {
    name: "internshipPlaceRequests",
    type: "list",
    store: "local",
    _data: SEED_INTERNSHIP_PLACE_REQUESTS
  },
  {
    name: "experiences",
    type: "list",
    store: "local",
    _data: SEED_EXPERIENCES
  },
  {
    name: "certificates",
    type: "list",
    store: "local",
    _data: SEED_CERTIFICATES
  },
  {
    name: "surveys",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "approvalRequests",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/timing-permissions/approvals" }
    },
    _data: []
  },
  {
    name: "approvalHistory",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "timingPermissions",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/timing-permissions/load" },
      create: { id: "fr/medu-internship/timing-permissions/create" },
      update: { id: "fr/medu-internship/timing-permissions/update" },
      cancel: { id: "fr/medu-internship/timing-permissions/cancel" },
      delete: { id: "fr/medu-internship/timing-permissions/delete" },
      "approve-item": { id: "fr/medu-internship/timing-permissions/approve-item" },
      "reject-item": { id: "fr/medu-internship/timing-permissions/reject-item" },
      "return-item": { id: "fr/medu-internship/timing-permissions/return-item" },
    },
    _data: []
  },
  {
    name: "notifications",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "uiState",
    type: "detail",
    store: "local",
    _data: {
      statCards: {
        visitCounts: {},
        visitLocks: {},
        prevValues: {},
        highlights: {}
      }
    }
  }
];
