/**
 * Store Actions using createStore API
 */

// Safe getter — createStore uses async lazy loading, so slices may be undefined on first access
function _list(key) {
  var value = Store.get()[key];
  return Array.isArray(value) ? value : [];
}

function _getCurrentUserId() {
  var currentUser = Store.get().currentUser;
  if (currentUser && currentUser.id) return currentUser.id;
  return null;
}

function _norm(value) {
  if (value == null) return '';
  return String(value).trim();
}

function _eq(a, b) {
  var left = _norm(a);
  var right = _norm(b);
  if (!left || !right) return false;
  return left === right;
}

function _findUserById(users, userId) {
  return (users || []).find(function (u) { return String(u.id) === String(userId); }) || null;
}

function _getCurrentActor(users) {
  var currentUser = Store.get().currentUser;
  if (currentUser && currentUser.id) {
    return _findUserById(users || Store.get().users || SEED_USERS, currentUser.id) || currentUser;
  }
  var cachedId = _getCurrentUserId();
  if (!cachedId) return null;
  return _findUserById(users || Store.get().users || SEED_USERS, cachedId);
}

function _resolveActor(users, actorId) {
  if (actorId) {
    var found = _findUserById(users || Store.get().users || SEED_USERS, actorId);
    if (found) return found;
    var currentUser = Store.get().currentUser;
    if (currentUser && String(currentUser.id || '') === String(actorId)) return currentUser;
    return null;
  }
  return _getCurrentActor(users);
}

function _orgPathTier(path) {
  var scope = (typeof window !== "undefined" && window.OrgPathScope) || null;
  if (scope && typeof scope.orgPathTier === "function") {
    return scope.orgPathTier(path);
  }
  return "unknown";
}

function _timingStageForActor(actor) {
  if (!actor) return null;
  if (actor.role === ROLES.REGION_EXPERT) return 1;
  if (actor.role === ROLES.PROVINCE_EXPERT) return 2;
  if (actor.role === ROLES.HQ) return 3;
  // نشست‌های واقعی ممکن است با roles.admin روی مسیر منطقه/استان بیایند (role=manager)؛
  // stage را از path استنتاج می‌کنیم تا کارتابل قابل اقدام بماند.
  var tier = _orgPathTier(actor.path || actor._orgPath || actor.orgPath || actor.regionPath || actor.provincePath || '');
  if (tier === 'region') return 1;
  if (tier === 'province') return 2;
  if (tier === 'hq') return 3;
  return null;
}

function _denyAccess(message) {
  Actions.showToast(message || 'شما مجاز به انجام این عملیات نیستید', 'error');
  return false;
}

function _outboxCacheKeysForActor(actor) {
  var actorPath = String(actor.path || actor._orgPath || actor.orgPath || actor.regionPath || actor.provincePath || '').trim();
  var actorRole = String(actor.role || '').trim();
  if (!actorRole && !actorPath) return [];
  return ['sig:' + actorRole + '|' + actorPath];
}

function _rememberTimingOutboxEntry(requestId, userId, tpSnapshot, action) {
  if (!requestId || !userId || !tpSnapshot) return;
  var state = Store.get() || {};
  var uiState = (state.uiState && typeof state.uiState === 'object') ? state.uiState : {};
  var byUser = (uiState.timingOutboxByUser && typeof uiState.timingOutboxByUser === 'object') ? uiState.timingOutboxByUser : {};
  var actor = state.currentUser || {};
  var keys = _outboxCacheKeysForActor(actor);
  if (!keys.length) return;
  var nextEntry = {
    requestId: String(requestId),
    entityId: String((tpSnapshot && tpSnapshot.id) || String(requestId).replace(/^ar_/, '')),
    action: action || 'approve',
    actedAt: DateUtils.nowTimestamp(),
    timingPermission: Object.assign({}, tpSnapshot),
  };
  var nextByUser = Object.assign({}, byUser);
  keys.forEach(function (k) {
    var current = (nextByUser[k] && typeof nextByUser[k] === 'object') ? nextByUser[k] : {};
    nextByUser[k] = Object.assign({}, current, { [String(requestId)]: nextEntry });
  });
  var nextUiState = Object.assign({}, uiState, { timingOutboxByUser: nextByUser });
  Store.update(function () { return { uiState: nextUiState }; });
  Store.persist('uiState', 'update', nextUiState);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('internship_timing_outbox_v1', JSON.stringify(nextByUser));
    }
  } catch (_err) {}
}

function _readTimingOutboxCacheMaps(actor) {
  var state = Store.get() || {};
  var uiState = (state.uiState && typeof state.uiState === 'object') ? state.uiState : {};
  var byUser = (uiState.timingOutboxByUser && typeof uiState.timingOutboxByUser === 'object') ? uiState.timingOutboxByUser : {};
  var lsByUser = {};
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      var raw = window.localStorage.getItem('internship_timing_outbox_v1');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') lsByUser = parsed;
      }
    }
  } catch (_err) {}
  return { byUser: byUser, lsByUser: lsByUser, uiState: uiState, keys: _outboxCacheKeysForActor(actor) };
}

function _persistTimingOutboxCache(uiState, nextByUser) {
  var nextUiState = Object.assign({}, uiState, { timingOutboxByUser: nextByUser });
  Store.update(function () { return { uiState: nextUiState }; });
  Store.persist('uiState', 'update', nextUiState);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('internship_timing_outbox_v1', JSON.stringify(nextByUser));
    }
  } catch (_err) {}
}

/** حذف ردیف‌های صندوق خروجی که پروندهٔشان ریست (draft) یا حذف شده — ریست HQ کش مرورگر را پاک نمی‌کند. */
async function _pruneStaleTimingOutboxCache() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  var state = Store.get() || {};
  var actor = state.currentUser || {};
  var userId = String(actor.id || '');
  if (!userId) return;

  var maps = _readTimingOutboxCacheMaps(actor);
  var entityIds = {};
  maps.keys.forEach(function (k) {
    var bucket = Object.assign({}, maps.byUser[k] || {}, maps.lsByUser[k] || {});
    Object.keys(bucket).forEach(function (requestId) {
      var entry = bucket[requestId] || {};
      var entityId = String(entry.entityId || String(requestId).replace(/^ar_/, ''));
      if (entityId) entityIds[entityId] = true;
    });
  });
  var ids = Object.keys(entityIds);
  if (!ids.length) return;

  var staleEntityIds = {};
  await Promise.all(ids.map(function (entityId) {
    return fetch('/api/v1/internship/timing-permissions/' + encodeURIComponent(entityId), {
      credentials: 'include',
      cache: 'no-store',
    }).then(function (res) {
      if (res.status === 404) {
        staleEntityIds[entityId] = true;
        return null;
      }
      return res.json().then(function (body) {
        var row = body && body.data ? body.data : null;
        var status = String((row && row.status) || '').toLowerCase();
        if (!row || status === 'draft') staleEntityIds[entityId] = true;
        return row;
      });
    }).catch(function () {
      staleEntityIds[entityId] = true;
    });
  }));

  if (!Object.keys(staleEntityIds).length) return;

  var nextByUser = Object.assign({}, maps.byUser);
  maps.keys.forEach(function (k) {
    var current = Object.assign({}, nextByUser[k] || {}, maps.lsByUser[k] || {});
    Object.keys(current).forEach(function (requestId) {
      var entry = current[requestId] || {};
      var entityId = String(entry.entityId || String(requestId).replace(/^ar_/, ''));
      if (staleEntityIds[entityId]) delete current[requestId];
    });
    nextByUser[k] = current;
  });
  _persistTimingOutboxCache(maps.uiState, nextByUser);
}

function _actorMatchesUserId(users, userId) {
  var actor = _getCurrentActor(users);
  if (!actor || !userId) return false;
  return String(actor.id) === String(userId);
}

function _studentBelongsToActorClass(actor, studentId, classes) {
  if (!actor || !studentId) return false;
  return (classes || []).some(function (cls) {
    if (!cls) return false;
    if (String(cls.supervisorId || '') !== String(actor.id)) return false;
    return Array.isArray(cls.studentIds) && cls.studentIds.some(function (sid) { return String(sid) === String(studentId); });
  });
}

function _canActorScoreStudent(actor, student, users, classes) {
  if (!actor || !student) return false;
  if (actor.role === ROLES.MANAGER) return _canActorAccessStudent(actor, student);
  if (actor.role === ROLES.SUPERVISOR || actor.role === ROLES.WORKSHOP_EXPERT) {
    return _studentBelongsToActorClass(actor, student.id, classes);
  }
  return false;
}

function _canActorReviewReport(actor, report, users, classes) {
  if (!actor || !report) return false;
  var student = _findStudentById(users, report.studentId);
  if (!student) return false;
  if (actor.role === ROLES.MANAGER) return _canActorAccessStudent(actor, student);
  if (actor.role === ROLES.SUPERVISOR || actor.role === ROLES.WORKSHOP_EXPERT) {
    return _studentBelongsToActorClass(actor, student.id, classes);
  }
  return false;
}

function _canActorManageClass(actor, cls) {
  if (!actor || actor.role !== ROLES.MANAGER || !cls) return false;
  return _eq(actor.school, cls.school);
}

function _canActorApproveCourse(actor, course, users) {
  if (!actor || !course) return false;
  if (actor.role === ROLES.HQ) return true;
  if (actor.role !== ROLES.PROVINCE_EXPERT && actor.role !== ROLES.REGION_EXPERT) return false;
  var owner = _findUserById(users, course.createdBy);
  var courseProvince = owner ? owner.province : course.province;
  var courseRegion = owner ? owner.region : course.region;
  if (actor.role === ROLES.PROVINCE_EXPERT) return _eq(actor.province, courseProvince);
  return _eq(actor.province, courseProvince) && _eq(actor.region, courseRegion);
}

function _canActorApproveCertificate(actor, cert, users) {
  if (!actor || !cert) return false;
  if (actor.role === ROLES.HQ) return true;
  if (actor.role !== ROLES.PROVINCE_EXPERT && actor.role !== ROLES.REGION_EXPERT) return false;
  var student = _findStudentById(users, cert.studentId);
  if (!student) {
    if (actor.role === ROLES.PROVINCE_EXPERT) return _eq(actor.province, cert.province);
    return _eq(actor.province, cert.province) && _eq(actor.region, cert.region);
  }
  if (actor.role === ROLES.PROVINCE_EXPERT) return _eq(actor.province, student.province);
  return _eq(actor.province, student.province) && _eq(actor.region, student.region);
}

function _canActorManageCenter(actor, centerLike) {
  if (!actor || ![ROLES.MANAGER, ROLES.REGION_EXPERT].includes(actor.role)) return false;
  var province = centerLike && centerLike.province;
  var region = centerLike && centerLike.region;
  if (province && !_eq(actor.province, province)) return false;
  if (actor.role === ROLES.REGION_EXPERT && region && !_eq(actor.region, region)) return false;
  return true;
}

function _canActorGenerateTimingCode(actor, approvalRequest, timingPermission) {
  if (!actor || actor.role !== ROLES.HQ || !approvalRequest || !timingPermission) return false;
  return approvalRequest.type === 'timing_permission' &&
    approvalRequest.status === 'approved' &&
    String(approvalRequest.entityId) === String(timingPermission.id);
}

function _canActorAccessStudent(actor, student) {
  if (!actor || !student) return false;
  if (actor.role === ROLES.HQ) return true;
  if (actor.role === ROLES.PROVINCE_EXPERT) return _eq(actor.province, student.province);
  if (actor.role === ROLES.REGION_EXPERT) {
    return _eq(actor.province, student.province) && _eq(actor.region, student.region);
  }
  if (actor.role === ROLES.MANAGER) {
    var ownSchool = _eq(actor.school, student.school);
    var hostedGuest = !!student.internshipGuestActive && _eq(actor.school, student.internshipHostSchool);
    return ownSchool || hostedGuest;
  }
  if (actor.role === ROLES.SUPERVISOR || actor.role === ROLES.WORKSHOP_EXPERT) {
    return _eq(actor.school, student.school);
  }
  if (actor.role === ROLES.STUDENT) return String(actor.id) === String(student.id);
  return false;
}

function _canActorAccessLocation(actor, location, users) {
  if (!actor || !location) return false;
  var student = _findUserById(users, location.studentId);
  if (student && student.role === ROLES.STUDENT) {
    return _canActorAccessStudent(actor, student);
  }
  if (actor.role === ROLES.HQ) return true;
  if (actor.role === ROLES.PROVINCE_EXPERT) return _eq(actor.province, location.province);
  if (actor.role === ROLES.REGION_EXPERT) {
    return _eq(actor.province, location.province) && _eq(actor.region, location.region);
  }
  if (actor.role === ROLES.MANAGER || actor.role === ROLES.SUPERVISOR || actor.role === ROLES.WORKSHOP_EXPERT) {
    return _eq(actor.province, location.province) && _eq(actor.region, location.region);
  }
  if (actor.role === ROLES.STUDENT) return String(actor.id) === String(location.studentId);
  return false;
}

function _findStudentById(users, studentId) {
  return (users || []).find(function (u) {
    return u.role === ROLES.STUDENT && String(u.id) === String(studentId);
  }) || null;
}

function _findManagerByScope(users, school, province, region) {
  var all = users || [];
  return all.find(function (u) {
    return u.role === ROLES.MANAGER &&
      _eq(u.school, school) &&
      _eq(u.province, province) &&
      _eq(u.region, region);
  }) || all.find(function (u) {
    return u.role === ROLES.MANAGER &&
      _eq(u.school, school) &&
      _eq(u.province, province);
  }) || all.find(function (u) {
    return u.role === ROLES.MANAGER && _eq(u.school, school);
  }) || null;
}

function _findRegionExpertByScope(users, province, region, provincePath, regionPath) {
  var all = users || [];
  // 1. Exact path match (most precise)
  if (regionPath) {
    var byRegionPath = all.find(function (u) { return u.role === ROLES.REGION_EXPERT && u.regionPath === regionPath; });
    if (byRegionPath) return byRegionPath;
  }
  // 2. Province path match (same province, any region — if no region expert covers this specific region)
  if (provincePath) {
    var byProvincePath = all.find(function (u) { return u.role === ROLES.REGION_EXPERT && u.provincePath === provincePath; });
    if (byProvincePath) return byProvincePath;
  }
  // 3. Name-based fallback (backward compatibility)
  return all.find(function (u) { return u.role === ROLES.REGION_EXPERT && _eq(u.province, province) && _eq(u.region, region); })
    || all.find(function (u) { return u.role === ROLES.REGION_EXPERT && _eq(u.province, province); })
    || all.find(function (u) { return u.role === ROLES.REGION_EXPERT; })
    || null;
}

function _findProvinceExpertByScope(users, province, provincePath) {
  var all = users || [];
  // 1. Exact path match
  if (provincePath) {
    var byPath = all.find(function (u) { return u.role === ROLES.PROVINCE_EXPERT && u.provincePath === provincePath; });
    if (byPath) return byPath;
  }
  // 2. Name-based fallback
  return all.find(function (u) { return u.role === ROLES.PROVINCE_EXPERT && _eq(u.province, province); })
    || all.find(function (u) { return u.role === ROLES.PROVINCE_EXPERT; })
    || null;
}

function _findHqExpert(users) {
  return (users || []).find(function (u) { return u.role === ROLES.HQ; }) || null;
}

function _normalizeScopeTypeByRole(role, scopeTypeInput) {
  var scopeType = String(scopeTypeInput || '').trim();
  if (role === ROLES.MANAGER) return 'school_only';
  if (role === ROLES.REGION_EXPERT) {
    return ['region_all', 'selected_schools'].includes(scopeType) ? scopeType : 'region_all';
  }
  if (role === ROLES.PROVINCE_EXPERT) {
    return ['province_all', 'selected_regions', 'selected_schools'].includes(scopeType) ? scopeType : 'province_all';
  }
  return '';
}

function _cleanStringList(values) {
  if (!Array.isArray(values)) return [];
  var seen = {};
  return values.map(function (v) { return String(v || '').trim(); }).filter(function (v) {
    if (!v) return false;
    if (seen[v]) return false;
    seen[v] = true;
    return true;
  });
}

function _isStudentInPlaceScope(student, place) {
  if (!student || !place) return false;
  var type = String(place.visibility_scope_type || '').trim();
  var ids = Array.isArray(place.visibility_scope_ids) ? place.visibility_scope_ids : [];
  var studentSchool = String(student.school || '').trim();
  var studentProvince = String(student.province || '').trim();
  var studentRegion = String(student.region || '').trim();
  if (type === 'school_only' || type === 'selected_schools') {
    return ids.includes(studentSchool);
  }
  if (type === 'region_all') {
    return ids.includes(studentProvince + '::' + studentRegion);
  }
  if (type === 'selected_regions') {
    return ids.includes(studentProvince + '::' + studentRegion);
  }
  if (type === 'province_all') {
    return ids.includes(studentProvince);
  }
  return false;
}

function _canManageInternshipPlace(actor) {
  if (!actor) return false;
  return [ROLES.MANAGER, ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT].includes(actor.role);
}

function _checkAndCloseCaseIfDone(requestId) {
  var request = _list('approvalRequests').find(function (ar) {
    return String(ar.id) === String(requestId);
  });
  if (!request) return;
  var tp = _list('timingPermissions').find(function (t) {
    return String(t.id) === String(request.entityId);
  });
  if (!tp) return;
  var items = Array.isArray(tp.items) ? tp.items : [];
  if (!items.length) return;
  var allDone = items.every(function (item) {
    var state = String((item.workflow && item.workflow.state) || item.state || '');
    return state === 'approved_final' || state === 'rejected_at_any_stage';
  });
  if (!allDone) return;
  var allApproved = items.every(function (item) {
    return String((item.workflow && item.workflow.state) || item.state || '') === 'approved_final';
  });
  var allRejected = items.every(function (item) {
    return String((item.workflow && item.workflow.state) || item.state || '') === 'rejected_at_any_stage';
  });
  var caseStatus = allApproved ? 'approved' : (allRejected ? 'rejected' : 'closed_mixed');
  var updatedRequests = _list('approvalRequests').map(function (ar) {
    return ar.id === requestId ? Object.assign({}, ar, { status: caseStatus, updatedAt: DateUtils.nowTimestamp() }) : ar;
  });
  Store.update(function () { return { approvalRequests: updatedRequests }; });
  Store.persist('approvalRequests', 'update', updatedRequests);
  var updatedTps = _list('timingPermissions').map(function (t) {
    return t.id === tp.id ? Object.assign({}, t, { status: caseStatus, updatedAt: DateUtils.nowTimestamp() }) : t;
  });
  Store.update(function () { return { timingPermissions: updatedTps }; });
  Store.persist('timingPermissions', 'update', updatedTps);
}

function _shouldEnforceModuleWrite(user) {
  if (!user || !user.role) return false;
  if (user.role === ROLES.STUDENT) return false;
  return true;
}

/** @returns {string|null} پیام خطا یا null اگر مجاز باشد */
function _guardStaffWriteRoute(route, user) {
  if (typeof assertLegacyRouteWrite !== "function") {
    return "تنظیمات دسترسی هنوز بارگذاری نشده است. لطفاً چند ثانیه بعد دوباره تلاش کنید.";
  }
  var actor = user || Store.get().currentUser;
  if (!_shouldEnforceModuleWrite(actor)) return null;
  var check = assertLegacyRouteWrite(route, actor);
  if (!check.ok) return check.reason;
  return null;
}

function _writeRouteForApprovalRequest(ar) {
  var t = String((ar && ar.type) || "");
  if (t === "timing_permission") return "timing-approvals";
  if (t === "certificate_approval") return "certificate-approve";
  return "requests";
}

function _gradesWriteRoute(actor) {
  if (actor && actor.role === ROLES.SUPERVISOR) return "grade-entry";
  return "grades";
}

function _denyStaffWrite(route, user) {
  var reason = _guardStaffWriteRoute(route, user);
  if (reason) {
    return reason;
  }
  return null;
}

const Actions = {
  // ===================== AUTH =====================

  login(nationalId, password) {
    const users = Store.get().users || SEED_USERS;
    const user = users.find(u => u.nationalId === nationalId && u.password === password);
    if (!user) return false;
    var nextRoute = getDefaultRouteForRole(user.role);

    Store.update(() => ({ currentUser: user, activeRoute: nextRoute }));
    Store.persist('currentUser', 'update', user);
    Store.persist('activeRoute', 'update', nextRoute);
    if (window.location.hash !== '#/' + nextRoute) {
      window.location.hash = '#/' + nextRoute;
    }
    refreshModel('userRole').catch(function () {});
    return true;
  },

  loginAsRole(role) {
    const users = Store.get().users || SEED_USERS;
    const user = users.find(u => u.role === role);
    if (!user) return false;
    var nextRoute = getDefaultRouteForRole(user.role);

    Store.update(() => ({ currentUser: user, activeRoute: nextRoute }));
    Store.persist('currentUser', 'update', user);
    Store.persist('activeRoute', 'update', nextRoute);
    if (window.location.hash !== '#/' + nextRoute) {
      window.location.hash = '#/' + nextRoute;
    }
    refreshModel('userRole').catch(function () {});
    return true;
  },

  logout() {
    if (typeof isLegacyDevLoginEnabled === 'function' && !isLegacyDevLoginEnabled()) {
      var cfg = (typeof window !== 'undefined' && window.ClientAppConfig) || {};
      var logoutUrl = cfg.AUTH_LOGOUT_URL || '/api/v1/sso/logout';
      var loginPath = cfg.LOGIN_PATH || '/login';
      fetch(logoutUrl, { method: 'POST', credentials: 'include' }).catch(function () {}).finally(function () {
        window.location.href = loginPath;
      });
      return;
    }
    Store.update(() => ({ currentUser: null, activeRoute: '', actionFeedback: null, userRole: null }));
    Store.persist('currentUser', 'update', null);
    Store.persist('activeRoute', 'update', '');
    Store.persist('actionFeedback', 'update', null);
  },

  async loadUserRole() {
    try { return await refreshModel('userRole'); } catch (_) {}
  },

  // ===================== NAVIGATION =====================

  navigate(route, queryParams) {
    var currentUser = Store.get().currentUser;
    var routePath = String(route || '').replace(/\?.*$/, '');
    var nextRoute = currentUser ? resolveAllowedRoute(currentUser.role, routePath, currentUser) : (routePath || 'dashboard');
    if (currentUser && typeof canAccessLegacyRouteForUser === 'function' && !canAccessLegacyRouteForUser(nextRoute, currentUser)) {
      Actions.showToast('به این بخش دسترسی ندارید.', 'warning');
      nextRoute =
        typeof fallbackRouteForModuleAccess === 'function'
          ? fallbackRouteForModuleAccess(currentUser)
          : getDefaultRouteForRole(currentUser.role);
    }
    Store.update(() => ({ activeRoute: nextRoute }));
    Store.persist('activeRoute', 'update', nextRoute);
    window.location.hash = '#/' + buildHashRoute(nextRoute, queryParams);
  },

  // ===================== TOAST =====================

  showToast(message, type = 'success', options) {
    var normalizedMessage = typeof message === 'string' ? message : String(message || '');
    var safeType = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'success';
    var opts = options && typeof options === 'object' ? options : {};
    var shouldMirrorToNotifications = opts.mirrorToNotifications !== false;
    var resolvedRecipientId = opts.recipientId != null ? opts.recipientId : _getCurrentUserId();
    if (shouldMirrorToNotifications && resolvedRecipientId != null && normalizedMessage) {
      var notifMessage = normalizedMessage.replace(/^اعلان جدید:\s*/, '').trim() || normalizedMessage;
      var notifType = opts.notificationType || ('toast_' + safeType);
      var relatedId = opts.relatedId != null ? opts.relatedId : null;
      var nowMs = Date.now();
      var existsRecently = _list('notifications').some(function (n) {
        if (String(n.recipientId || '') !== String(resolvedRecipientId)) return false;
        if (String(n.type || '') !== String(notifType)) return false;
        if (String(n.message || '') !== String(notifMessage)) return false;
        var ts = (typeof n.createdAt === 'number') ? n.createdAt : Date.parse(String(n.createdAt || ''));
        if (!Number.isFinite(ts)) return false;
        return Math.abs(nowMs - ts) < 3000;
      });
      if (!existsRecently) {
        var ntf = {
          id: 'ntf_' + nowMs + '_' + Math.random().toString(36).substr(2, 4),
          recipientId: resolvedRecipientId,
          type: notifType,
          message: notifMessage,
          relatedId: relatedId,
          isRead: false,
          createdAt: nowMs
        };
        var notifUpdated = [..._list('notifications'), ntf];
        Store.update(function () { return { notifications: notifUpdated }; });
        Store.persist('notifications', 'update', notifUpdated);
      }
    }
    var nowTs = Date.now();
    var durationMs = Number(opts.durationMs);
    if (!Number.isFinite(durationMs) || durationMs <= 0) durationMs = 3500;
    var activeToasts = _list('toasts').filter(function (t) {
      if (!t || t.closing) return false;
      if (String(t.message || '') !== normalizedMessage) return false;
      var createdAt = Number(t.createdAt || 0);
      return Number.isFinite(createdAt) && createdAt > 0 && nowTs - createdAt < 2000;
    });
    if (activeToasts.length > 0) return;
    const id = nowTs + '_' + Math.random().toString(36).slice(2, 6);
    const updated = [..._list('toasts'), { id, message: normalizedMessage, type: safeType, closing: false, createdAt: nowTs, durationMs: durationMs }];
    Store.update(() => ({ toasts: updated }));
    setTimeout(() => Actions.removeToast(id), durationMs);
  },

  removeToast(id) {
    const current = _list('toasts');
    const target = current.find(t => t.id === id);
    if (!target) return;
    if (target.closing) {
      const updated = current.filter(t => t.id !== id);
      Store.update(() => ({ toasts: updated }));
      return;
    }
    const marked = current.map(function (toast) {
      if (toast.id !== id) return toast;
      return Object.assign({}, toast, { closing: true });
    });
    Store.update(() => ({ toasts: marked }));
    setTimeout(function () {
      const updated = _list('toasts').filter(function (toast) { return toast.id !== id; });
      Store.update(() => ({ toasts: updated }));
    }, 240);
  },

  setActionFeedback(payload) {
    const feedback = payload ? Object.assign({}, payload) : null;
    Store.update(() => ({ actionFeedback: feedback }));
    Store.persist('actionFeedback', 'update', feedback);
  },

  clearActionFeedback() {
    Store.update(() => ({ actionFeedback: null }));
    Store.persist('actionFeedback', 'update', null);
  },

  presentActionFeedback(payload) {
    var config = payload || {};
    var mode = config.mode || 'toast';
    var type = config.type || 'success';
    var title = config.title || 'عملیات انجام شد';
    var message = config.message || title;

    if (mode !== 'page') {
      Actions.showToast(message, type);
      return;
    }

    var currentRoute = Store.get().activeRoute || getRouteFromHash() || 'dashboard';
    if (currentRoute === 'action-feedback') currentRoute = config.fromRoute || 'dashboard';

    var feedback = Object.assign({
      id: 'fb_' + Date.now(),
      type: type,
      title: title,
      message: message,
      description: '',
      icon: type === 'success' ? 'task_alt' : type === 'warning' ? 'warning' : type === 'error' ? 'error' : 'info',
      actionKindLabel: 'ثبت عملیات',
      meta: [],
      nextSteps: [],
      createdAt: DateUtils.nowTimestamp(),
      fromRoute: currentRoute,
      backRoute: currentRoute,
      nextRoute: currentRoute,
      primaryLabel: 'ادامه',
      secondaryLabel: 'بازگشت'
    }, config);

    Actions.setActionFeedback(feedback);
    Actions.navigate('action-feedback');
  },

  // ===================== LOCATIONS =====================

  getStudentLocationAccessState(studentId) {
    var users = Store.get().users || SEED_USERS;
    var student = _findStudentById(users, studentId);
    if (!student) {
      return { allowed: false, reason: 'اطلاعات هنرجو یافت نشد.' };
    }
    return { allowed: true, reason: '' };
  },

  updateHqConsentLocationPdf(payload) {
    var writeDeny = _denyStaffWrite("hq-settings");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var currentUser = Store.get().currentUser;
    if (!currentUser || currentUser.role !== ROLES.HQ) {
      return _denyAccess('فقط ستاد می‌تواند فایل مرجع رضایت‌نامه را تغییر دهد');
    }
    var uiState = Store.get().uiState || {};
    var hqSettings = uiState.hqSettings || {};
    var nextFile = null;
    if (payload && typeof payload === 'object') {
      nextFile = {
        name: String(payload.name || 'consent.pdf'),
        size: Number(payload.size || 0),
        type: String(payload.type || 'application/pdf'),
        dataUrl: String(payload.dataUrl || ''),
        updatedAt: payload.updatedAt || Date.now(),
        updatedBy: payload.updatedBy || currentUser.id
      };
    }
    var nextUiState = Object.assign({}, uiState, {
      hqSettings: Object.assign({}, hqSettings, {
        consentLocationPdf: nextFile
      })
    });
    Store.update(function () { return { uiState: nextUiState }; });
    Store.persist('uiState', 'update', nextUiState);
    return true;
  },

  getStudentReportAccessState(studentId) {
    var users = Store.get().users || SEED_USERS;
    var student = _findStudentById(users, studentId);
    if (!student) {
      return { allowed: false, reason: 'اطلاعات هنرجو یافت نشد.' };
    }
    return { allowed: true, reason: '' };
  },

  addLocation(data, options) {
    var users = Store.get().users || SEED_USERS;
    var actor = _resolveActor(users, options && options.actorId);
    var student = _findStudentById(users, data && data.studentId);
    if (!actor || actor.role !== ROLES.STUDENT || !student || String(actor.id) !== String(student.id)) {
      _denyAccess('فقط هنرجو می‌تواند محل کارآموزی خودش را ثبت یا ویرایش کند');
      return null;
    }
    var locationAccess = Actions.getStudentLocationAccessState(student.id);
    if (!locationAccess.allowed) {
      Actions.showToast(locationAccess.reason || 'شما مجاز به ثبت محل کارآموزی نیستید.', 'error');
      return null;
    }
    const desiredStatus = (options && options.status) || data.status || 'submitted';
    const today = Utils.today();
    const locations = _list('locations');
    const existingIndex = locations.findIndex(function (l) {
      return (data.id && l.id === data.id) || (!data.id && l.studentId === data.studentId);
    });
    const existing = existingIndex >= 0 ? locations[existingIndex] : null;

    const loc = Object.assign({}, existing || {}, data, {
      id: existing && existing.id ? existing.id : (data.id || ('loc_' + Date.now())),
      status: desiredStatus,
      createdAt: existing && existing.createdAt ? existing.createdAt : today,
      updatedAt: today
    });

    // On re-submit, reset correction and verification fields for student-managed records.
    if (desiredStatus === 'submitted') {
      loc.correctionNote = '';
      if (loc.assignedByManager !== true) {
        loc.verified = false;
        loc.verifiedBy = null;
        loc.verifiedAt = null;
      }
    }

    const updated = existingIndex >= 0
      ? locations.map(function (item, idx) { return idx === existingIndex ? loc : item; })
      : locations.concat([loc]);
    Store.update(() => ({ locations: updated }));
    Store.persist('locations', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: desiredStatus === 'draft' ? 'پیش‌نویس محل کارآموزی ذخیره شد' : 'درخواست محل کارآموزی ثبت شد',
      type: 'success',
      actionKindLabel: desiredStatus === 'draft' ? 'ذخیره پیش‌نویس' : 'ثبت محل'
    });
    return loc;
  },

  updateLocationStatus(id, status, options) {
    var writeDeny = _denyStaffWrite("location-review");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    const note = options && typeof options.note === 'string' ? options.note.trim() : '';
    const actorId = options && options.actorId ? options.actorId : null;
    const users = Store.get().users || SEED_USERS;
    const allLocations = _list('locations');
    const targetLocation = allLocations.find(function (l) { return l.id === id; });

    if (!targetLocation) {
      Actions.showToast('درخواست محل کارآموزی یافت نشد', 'error');
      return false;
    }
    if (actorId) {
      if (!_actorMatchesUserId(users, actorId)) {
        _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
        return false;
      }
      var actor = _findUserById(users, actorId);
      if (actor && !_canActorAccessLocation(actor, targetLocation, users)) {
        Actions.showToast('شما مجاز به تغییر وضعیت این درخواست نیستید', 'error');
        return false;
      }
    }

    let target = null;
    const updated = allLocations.map(function (l) {
      if (l.id !== id) return l;
      const patch = {
        status: status,
        updatedAt: Utils.today(),
        managerDecisionBy: actorId || l.managerDecisionBy || null,
        managerDecisionAt: Utils.today()
      };
      if (status === 'approved') {
        patch.correctionNote = '';
        patch.rejectionNote = '';
        patch.managerDecisionNote = '';
      } else if (status === 'returned') {
        patch.correctionNote = note;
        patch.rejectionNote = '';
        patch.managerDecisionNote = note;
      } else if (status === 'rejected') {
        patch.rejectionNote = note;
        patch.correctionNote = '';
        patch.managerDecisionNote = note;
      }
      target = Object.assign({}, l, patch);
      return target;
    });
    Store.update(() => ({ locations: updated }));
    Store.persist('locations', 'update', updated);

    if (target && target.studentId) {
      if (status === 'approved') {
        Actions._notify(target.studentId, 'location_approved', 'محل کارآموزی شما تایید شد', target.id);
      } else if (status === 'returned') {
        Actions._notify(target.studentId, 'location_returned', 'محل کارآموزی شما جهت اصلاح بازگردانده شد' + (note ? ': ' + note : ''), target.id);
      } else if (status === 'rejected') {
        Actions._notify(target.studentId, 'location_rejected', 'محل کارآموزی شما رد شد' + (note ? ': ' + note : ''), target.id);
      }
    }

    if (status === 'approved') {
      Actions.showToast('محل کارآموزی تأیید شد', 'success');
      return true;
    }
    if (status === 'returned') {
      Actions.showToast('درخواست جهت اصلاح بازگردانده شد', 'warning');
      return true;
    }
    Actions.showToast('محل کارآموزی رد شد', 'error');
    return true;
  },

  // ===================== CLASSES =====================

  addClass(data) {
    var writeDeny = _denyStaffWrite("classes");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    var actor = _resolveActor(users, data && data.createdBy);
    if (!actor || !_canActorManageClass(actor, data || {})) {
      _denyAccess('شما مجاز به ایجاد کلاس برای این مدرسه نیستید');
      return null;
    }
    const cls = { id: 'cls_' + Date.now(), ...data, studentIds: [] };
    const updated = [..._list('classes'), cls];
    Store.update(() => ({ classes: updated }));
    Store.persist('classes', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: 'کلاس جدید ایجاد شد',
      type: 'success',
      actionKindLabel: 'ایجاد کلاس'
    });
    return cls;
  },

  addStudentToClass(classId, studentId) {
    var writeDeny = _denyStaffWrite("classes");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    const classes = _list('classes');
    const target = classes.find(c => c.id === classId);
    if (!target) {
      Actions.presentActionFeedback({ mode: 'toast', type: 'error', message: 'کلاس یافت نشد' });
      return;
    }
    if (!actor || !_canActorManageClass(actor, target)) {
      _denyAccess('شما مجاز به افزودن هنرجو به این کلاس نیستید');
      return;
    }
    var student = _findStudentById(users, studentId);
    if (!student || !_canActorAccessStudent(actor, student)) {
      _denyAccess('این هنرجو در حوزه دسترسی شما نیست');
      return;
    }
    const maxCapacity = Number(target.maxStudents || 30);
    if (target.studentIds.includes(studentId)) {
      Actions.presentActionFeedback({ mode: 'toast', type: 'warning', message: 'هنرجو قبلا به این کلاس اضافه شده است' });
      return;
    }
    if (target.studentIds.length >= maxCapacity) {
      Actions.presentActionFeedback({ mode: 'toast', type: 'warning', message: 'ظرفیت کلاس تکمیل شده است' });
      return;
    }

    const updated = classes.map(c =>
      c.id === classId
        ? { ...c, studentIds: [...c.studentIds, studentId] }
        : c
    );
    Store.update(() => ({ classes: updated }));
    Store.persist('classes', 'update', updated);
    const cls = updated.find(c => c.id === classId);
    Actions.presentActionFeedback({
      mode: 'toast',
      type: 'success',
      message: 'هنرجو به کلاس اضافه شد',
      actionKindLabel: 'افزودن هنرجو'
    });
    if (cls) {
      Actions._notify(studentId, 'class_assigned', 'به کلاس «' + cls.name + '» کارورزی اضافه شدید. برای مشاهده اطلاعات کلاس وارد داشبورد شوید.', classId);
    }
  },

  assignSupervisor(classId, supervisorId) {
    var writeDeny = _denyStaffWrite("classes");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var classes = _list('classes');
    var target = classes.find(function (cls) { return cls.id === classId; });
    var supervisor = _findUserById(users, supervisorId);
    if (!target || !actor || !_canActorManageClass(actor, target)) {
      _denyAccess('شما مجاز به تخصیص مربی برای این کلاس نیستید');
      return false;
    }
    if (!supervisor || ![ROLES.SUPERVISOR, ROLES.WORKSHOP_EXPERT].includes(supervisor.role) || !_eq(supervisor.school, actor.school)) {
      _denyAccess('مربی انتخاب‌شده برای این مدرسه معتبر نیست');
      return false;
    }
    const updated = _list('classes').map(c => c.id === classId ? { ...c, supervisorId } : c);
    Store.update(() => ({ classes: updated }));
    Store.persist('classes', 'update', updated);

    Actions.showToast('مربی ناظر تخصیص یافت');
  },

  // ===================== REPORTS =====================

  addReport(data) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var student = _findStudentById(users, data && data.studentId);
    if (!actor || actor.role !== ROLES.STUDENT || !student || String(actor.id) !== String(student.id)) {
      _denyAccess('فقط هنرجو می‌تواند گزارش روزانه خودش را ثبت کند');
      return null;
    }
    const rep = { id: 'rep_' + Date.now(), ...data, status: 'submitted', createdAt: Utils.today() };
    const updated = [..._list('reports'), rep];
    Store.update(() => ({ reports: updated }));
    Store.persist('reports', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: 'گزارش روزانه ثبت شد',
      type: 'success',
      actionKindLabel: 'ثبت گزارش'
    });
    return rep;
  },

  updateReportStatus(id, status) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var writeDeny = _denyStaffWrite("reports-review", actor);
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var classes = _list('classes');
    var report = _list('reports').find(function (item) { return item.id === id; });
    if (!report) {
      Actions.showToast('گزارش یافت نشد', 'error');
      return false;
    }
    if (!actor || !_canActorReviewReport(actor, report, users, classes)) {
      _denyAccess('شما مجاز به بررسی این گزارش نیستید');
      return false;
    }
    const updated = _list('reports').map(r => r.id === id ? { ...r, status } : r);
    Store.update(() => ({ reports: updated }));
    Store.persist('reports', 'update', updated);

    Actions.showToast(status === 'approved' ? 'گزارش تأیید شد' : 'گزارش بررسی شد');
  },

  // ===================== SCORES =====================

  updateScore(studentId, courseId, scoreData) {
    var users = Store.get().users || SEED_USERS;
    var classes = _list('classes');
    var actor = _getCurrentActor(users);
    var writeDeny = _denyStaffWrite(_gradesWriteRoute(actor), actor);
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var student = _findStudentById(users, studentId);
    if (!actor || !student || !_canActorScoreStudent(actor, student, users, classes)) {
      _denyAccess('شما مجاز به ثبت نمره برای این هنرجو نیستید');
      return false;
    }
    const scores = _list('scores');
    const existing = scores.find(sc => sc.studentId === studentId && sc.courseId === courseId);

    let updated;
    if (existing) {
      updated = scores.map(sc =>
        sc.studentId === studentId && sc.courseId === courseId
          ? { ...sc, ...scoreData }
          : sc
      );
    } else {
      updated = [...scores, {
        id: 'sc_' + Date.now(),
        studentId,
        courseId,
        ...scoreData,
        isFinalized: false
      }];
    }
    Store.update(() => ({ scores: updated }));
    Store.persist('scores', 'update', updated);

    Actions.showToast('نمره ثبت شد');
    return true;
  },

  finalizeScore(studentId, courseId) {
    var users = Store.get().users || SEED_USERS;
    var classes = _list('classes');
    var actor = _getCurrentActor(users);
    var writeDeny = _denyStaffWrite(_gradesWriteRoute(actor), actor);
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var student = _findStudentById(users, studentId);
    if (!actor || !student || !_canActorScoreStudent(actor, student, users, classes)) {
      _denyAccess('شما مجاز به نهایی‌کردن نمره این هنرجو نیستید');
      return false;
    }
    const updated = _list('scores').map(sc =>
      sc.studentId === studentId && sc.courseId === courseId
        ? { ...sc, isFinalized: true, finalizedAt: Utils.today() }
        : sc
    );
    Store.update(() => ({ scores: updated }));
    Store.persist('scores', 'update', updated);

    Actions.showToast('نمره نهایی شد');
    return true;
  },

  // ===================== CENTERS =====================

  addCenter(data) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var writeDeny = _denyStaffWrite("centers", actor);
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    if (!actor || !_canActorManageCenter(actor, data || {})) {
      _denyAccess('شما مجاز به ثبت مرکز در این محدوده نیستید');
      return null;
    }
    const center = { id: 'ctr_' + Date.now(), ...data, averageRating: 0, totalRatings: 0, isApproved: false, createdAt: Utils.today() };
    const updated = [..._list('centers'), center];
    Store.update(() => ({ centers: updated }));
    Store.persist('centers', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: 'مرکز کارآموزی ثبت شد',
      type: 'success',
      actionKindLabel: 'ثبت مرکز'
    });
    return center;
  },

  rateCenter(centerId, rating) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    if (!actor || actor.role !== ROLES.STUDENT) {
      _denyAccess('فقط هنرجو می‌تواند به مراکز امتیاز بدهد');
      return false;
    }
    const updated = _list('centers').map(c => {
      if (c.id !== centerId) return c;
      const total = c.totalRatings + 1;
      const avg = ((c.averageRating * c.totalRatings) + rating) / total;
      return { ...c, averageRating: Math.round(avg * 10) / 10, totalRatings: total };
    });
    Store.update(() => ({ centers: updated }));
    Store.persist('centers', 'update', updated);

    Actions.showToast('امتیاز شما ثبت شد');
    return true;
  },

  updateCenterApproval(id, approved) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var writeDeny = _denyStaffWrite("centers", actor);
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var center = _list('centers').find(function (item) { return item.id === id; });
    if (!center) {
      Actions.showToast('مرکز یافت نشد', 'error');
      return false;
    }
    if (!actor || !_canActorManageCenter(actor, center)) {
      _denyAccess('شما مجاز به تأیید این مرکز نیستید');
      return false;
    }
    const updated = _list('centers').map(c => c.id === id ? { ...c, isApproved: approved } : c);
    Store.update(() => ({ centers: updated }));
    Store.persist('centers', 'update', updated);

    Actions.showToast(
      approved ? 'مرکز تأیید شد' : 'مرکز رد شد',
      approved ? 'success' : 'error'
    );
    return true;
  },

  // ===================== EXPERIENCES =====================

  addExperience(data) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var student = _findStudentById(users, data && data.studentId);
    if (!actor || actor.role !== ROLES.STUDENT || !student || String(actor.id) !== String(student.id)) {
      _denyAccess('فقط هنرجو می‌تواند تجربه خودش را ثبت کند');
      return null;
    }
    const exp = { id: 'exp_' + Date.now(), ...data, status: 'pending_approval', likes: 0, createdAt: Utils.today() };
    const updated = [..._list('experiences'), exp];
    Store.update(() => ({ experiences: updated }));
    Store.persist('experiences', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: 'تجربه ثبت شد',
      type: 'success',
      actionKindLabel: 'ثبت تجربه'
    });
    return exp;
  },

  // ===================== SURVEYS =====================

  submitSurvey(data) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var student = _findStudentById(users, data && data.studentId);
    if (!actor || actor.role !== ROLES.STUDENT || !student || String(actor.id) !== String(student.id)) {
      _denyAccess('فقط هنرجو می‌تواند نظرسنجی خودش را ثبت کند');
      return null;
    }
    const survey = { id: 'srv_' + Date.now(), ...data, submittedAt: Utils.today() };
    const updated = [..._list('surveys'), survey];
    Store.update(() => ({ surveys: updated }));
    Store.persist('surveys', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: 'نظرسنجی با موفقیت ثبت شد',
      type: 'success',
      actionKindLabel: 'ثبت نظرسنجی'
    });
    return survey;
  },

  // ===================== COURSES =====================

  approveCourse(id) {
    var writeDeny = _denyStaffWrite("course-approval");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var course = _list('courses').find(function (item) { return item.id === id; });
    if (!course) {
      Actions.showToast('دوره یافت نشد', 'error');
      return false;
    }
    if (!actor || !_canActorApproveCourse(actor, course, users)) {
      _denyAccess('شما مجاز به تأیید این دوره نیستید');
      return false;
    }
    const updated = _list('courses').map(c => c.id === id ? { ...c, approvalStatus: 'approved' } : c);
    Store.update(() => ({ courses: updated }));
    Store.persist('courses', 'update', updated);

    Actions.showToast('دوره تأیید شد');
    return true;
  },

  // ===================== CERTIFICATES =====================

  issueCertificate(studentId, courseId) {
    var writeDeny = _denyStaffWrite("certificate-issue");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    const users = Store.get().users || SEED_USERS;
    const scores = _list('scores');
    const student = users.find(u => u.id === studentId);
    const score = scores.find(sc => sc.studentId === studentId && sc.courseId === courseId);
    const actor = _getCurrentActor(users);

    if (!student || !score) return;
    if (!actor || actor.role !== ROLES.MANAGER || !_canActorAccessStudent(actor, student)) {
      _denyAccess('شما مجاز به صدور گواهی برای این هنرجو نیستید');
      return null;
    }

    const cert = {
      id: 'cert_' + Date.now(),
      studentId,
      courseId,
      studentName: student.name,
      nationalId: student.nationalId,
      studentCode: student.studentCode,
      grade: student.grade,
      major: student.major,
      school: student.school,
      courseHours: student.courseHours,
      scoreNumeric: score.finalScore || (score.supervisorScore.calculated + score.workshopScore.calculated),
      trackingCode: 'TRK' + Math.random().toString(36).substring(2, 10).toUpperCase(),
      issueDate: Utils.today(),
      stage1Approved: true,
      stage2Approved: false
    };

    const updated = [..._list('certificates'), cert];
    Store.update(() => ({ certificates: updated }));
    Store.persist('certificates', 'update', updated);

    Actions.presentActionFeedback({
      mode: 'toast',
      message: 'گواهی صادر شد',
      type: 'success',
      actionKindLabel: 'صدور گواهی'
    });
    return cert;
  },

  approveCertificate(certId) {
    var writeDeny = _denyStaffWrite("certificate-approve");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var cert = _list('certificates').find(function (item) { return item.id === certId; });
    if (!cert) {
      Actions.showToast('گواهی یافت نشد', 'error');
      return false;
    }
    if (!actor || !_canActorApproveCertificate(actor, cert, users)) {
      _denyAccess('شما مجاز به تأیید این گواهی نیستید');
      return false;
    }
    const updated = _list('certificates').map(c =>
      c.id === certId ? { ...c, stage2Approved: true } : c
    );
    Store.update(() => ({ certificates: updated }));
    Store.persist('certificates', 'update', updated);

    Actions.showToast('گواهی تأیید شد');
    return true;
  },

  // ===================== APPROVAL ENGINE =====================

  createApprovalRequest(type, entityId, levels, createdBy) {
    var users = Store.get().users || SEED_USERS;
    var creator = _findUserById(users, createdBy);
    const ar = {
      id: 'ar_' + Date.now(),
      type: type,
      entityId: entityId,
      currentLevel: 0,
      // Source: organizational address of who created the request
      sourcePath: creator ? (creator.path || creator.regionPath || creator.provincePath || null) : null,
      sourceProvincePath: creator ? (creator.provincePath || null) : null,
      sourceRegionPath: creator ? (creator.regionPath || null) : null,
      levels: levels.map(function (l, i) {
        return {
          role: l.role,
          userId: l.userId,
          label: l.label,
          // Destination: organizational address of who will review this level
          path: l.path || null,
          status: i === 0 ? 'pending' : 'waiting',
          viewedAt: null,
          decidedAt: null,
          comment: '',
          assignedAt: i === 0 ? DateUtils.nowTimestamp() : null
        };
      }),
      status: 'in_progress',
      createdBy: createdBy,
      createdAt: DateUtils.nowTimestamp(),
      updatedAt: DateUtils.nowTimestamp()
    };
    const updated = [..._list('approvalRequests'), ar];
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    Actions._logApproval(ar.id, 'submit', -1, 0, createdBy, '', '');
    if (levels[0] && levels[0].userId) {
      Actions._notify(levels[0].userId, 'approval_pending', 'درخواست جدیدی برای بررسی ارسال شده است', ar.id);
    }
    return ar;
  },

  markApprovalViewed(requestId, userId) {
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return false;
    }
    const updated = _list('approvalRequests').map(function (ar) {
      if (ar.id !== requestId) return ar;
      var levels = ar.levels.map(function (l, i) {
        if (i === ar.currentLevel && l.userId === userId && !l.viewedAt) {
          return Object.assign({}, l, { viewedAt: DateUtils.nowTimestamp(), status: l.status === 'pending' ? 'viewed' : l.status });
        }
        return l;
      });
      return Object.assign({}, ar, { levels: levels, updatedAt: DateUtils.nowTimestamp() });
    });
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    var ar = updated.find(function (a) { return a.id === requestId; });
    if (ar) Actions._logApproval(requestId, 'view', ar.currentLevel, ar.currentLevel, userId, '', '');
    return true;
  },

  canActOnTimingPermissionItem(requestId, itemId, userId) {
    var users = Store.get().users || SEED_USERS;
    var actor = _resolveActor(users, userId);
    if (!actor) return { canAct: false, reason: 'کاربر نامعتبر است' };

    var currentUser = Store.get().currentUser || actor;
    if (typeof assertLegacyRouteWrite === 'function' && currentUser) {
      var writeCheck = assertLegacyRouteWrite('timing-approvals', currentUser);
      if (!writeCheck.ok) {
        return {
          canAct: false,
          reason: writeCheck.reason,
        };
      }
    } else if (typeof canWriteLegacyRouteForUser === 'function' && currentUser) {
      if (!canWriteLegacyRouteForUser('timing-approvals', currentUser)) {
        return {
          canAct: false,
          reason: 'دسترسی شما به این بخش فقط مشاهده است و امکان تأیید یا رد وجود ندارد',
        };
      }
    } else {
      return {
        canAct: false,
        reason: 'تنظیمات دسترسی هنوز بارگذاری نشده است. لطفاً چند ثانیه بعد دوباره تلاش کنید.',
      };
    }

    var request = _list('approvalRequests').find(function (ar) {
      return String(ar.id) === String(requestId);
    });
    if (!request) return { canAct: false, reason: 'درخواست یافت نشد' };

    if (String(request.type || '') !== 'timing_permission') {
      return { canAct: false, reason: 'نوع درخواست نامعتبر است' };
    }

    var allowedStatuses = ['in_progress', 'returned', 'approved', 'rejected', 'closed_mixed'];
    var reqStatus = request.status || request.workflowStatus || '';
    if (allowedStatuses.indexOf(reqStatus) === -1) {
      return { canAct: false, reason: 'درخواست در وضعیت قابل اقدام نیست' };
    }

    // If no itemId → legacy request-level check (backward compat)
    if (itemId == null) {
      var levels0 = Array.isArray(request.levels) ? request.levels : [];
      var curLevel0 = levels0[Number(request.currentLevel)];
      if (!curLevel0) return { canAct: false, reason: 'سطح جاری نامعتبر است' };
      var isOwner0 = String(curLevel0.userId || '') === String((actor && actor.id) || userId || '');
      if (!isOwner0) return { canAct: false, reason: 'این مرحله در اختیار شما نیست' };
      var lvlStatus0 = String(curLevel0.status || '');
      if (lvlStatus0 !== 'pending' && lvlStatus0 !== 'viewed') return { canAct: false, reason: 'این مرحله قبلا تعیین تکلیف شده است' };
      return { canAct: true, requestId: requestId, itemId: null };
    }

    // Per-item check: find the timing permission and the specific item
    var tp = _list('timingPermissions').find(function (t) {
      return String(t.id) === String(request.entityId);
    }) || request.timingPermission || null;
    if (!tp) return { canAct: false, reason: 'مجوز زمان‌بندی یافت نشد' };

    var items = Array.isArray(tp.items) ? tp.items : [];
    var item = items.find(function (it) { return String(it.id) === String(itemId); });
    if (!item) return { canAct: false, reason: 'آیتم مجوز یافت نشد' };

    var workflow = item.workflow || {};
    var itemState = String(workflow.state || item.state || '');
    var currentStage = Number(workflow.currentStage || item.currentStage || 1);
    if (!Number.isFinite(currentStage) || currentStage < 1 || currentStage > 3) currentStage = 1;

    // needs_manager_correction means it's back with the manager — experts cannot act
    if (itemState === 'needs_manager_correction') {
      return { canAct: false, reason: 'این مجوز بازگشت به مدیر داده شده و در انتظار اصلاح مدیر است' };
    }
    // Item must be pending at its current stage
    var isPending = itemState === ('pending_stage_' + currentStage) || itemState === ('needs_correction_stage_' + currentStage);
    if (!isPending) {
      return { canAct: false, reason: 'این مجوز در وضعیت قابل اقدام نیست' };
    }

    var levels = Array.isArray(request.levels) ? request.levels : [];
    var stageLevel = levels[currentStage - 1]; // stages are 1-indexed, levels are 0-indexed
    if (stageLevel) {
      // Legacy local-store AR: check assigned userId
      var isLevelOwner = String(stageLevel.userId || '') === String((actor && actor.id) || userId || '');
      if (!isLevelOwner) return { canAct: false, reason: 'این مرحله در اختیار شما نیست' };
    } else {
      // Gateway-backed AR (levels:[]): check actor stage by role/path
      var actorStage = _timingStageForActor(actor);
      if (actorStage == null) return { canAct: false, reason: 'نقش شما مجاز به اقدام در این پرونده نیست' };
      if (actorStage !== currentStage) return { canAct: false, reason: 'این مرحله در نوبت شما نیست' };
    }

    return { canAct: true, requestId: requestId, itemId: itemId };
  },

  approveTimingPermissionItem(requestId, itemId, userId, comment) {
    var access = Actions.canActOnTimingPermissionItem(requestId, itemId, userId);
    if (!access.canAct) {
      Actions.showToast(access.reason || 'عدم دسترسی به این مجوز', 'error');
      return null;
    }
    var request = _list('approvalRequests').find(function (ar) { return String(ar.id) === String(requestId); });
    var tp = _list('timingPermissions').find(function (t) { return String(t.id) === String(request && request.entityId); })
      || (request && request.timingPermission) || null;
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    var item = items.find(function (it) { return String(it.id) === String(itemId); });
    var workflow = Object.assign({}, (item && item.workflow) || {});
    var currentStage = Number(workflow.currentStage || (item && item.currentStage) || 1);
    var newStage = currentStage;
    var newState, locked, finalDecision;
    if (currentStage >= 3) {
      newState = 'approved_final';
      newStage = 3;
      locked = true;
      finalDecision = 'approved';
    } else {
      newStage = currentStage + 1;
      newState = 'pending_stage_' + newStage;
      locked = false;
      finalDecision = null;
    }
    var stageDecisions = Object.assign({}, workflow.stageDecisions || {
      '1': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' },
      '2': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' },
      '3': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' }
    });
    stageDecisions[String(currentStage)] = Object.assign({}, stageDecisions[String(currentStage)], {
      status: 'approved', decidedAt: DateUtils.nowTimestamp(), comment: comment || ''
    });
    var updatedWorkflow = Object.assign({}, workflow, {
      currentStage: newStage, state: newState, locked: locked, finalDecision: finalDecision,
      stageDecisions: stageDecisions, lastActionAt: DateUtils.nowTimestamp(), lastActionBy: userId
    });
    var updatedItems = items.map(function (it) {
      return String(it.id) !== String(itemId) ? it : Object.assign({}, it, {
        state: newState, currentStage: newStage, isLocked: locked, workflow: updatedWorkflow, updatedAt: DateUtils.nowTimestamp()
      });
    });
    if (tp) {
      var updatedTps = _list('timingPermissions').map(function (t) {
        return String(t.id) !== String(tp.id) ? t : Object.assign({}, t, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() });
      });
      Store.update(function () { return { timingPermissions: updatedTps }; });
    }
    Store.persist('timingPermissions', 'approve-item', { requestId: requestId, itemId: itemId, comment: comment || '' }).then(function () {
      refreshTimingPermissionModels({ force: true });
    });
    var tpSnapshotApprove = tp
      ? Object.assign({}, tp, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() })
      : ((request && request.timingPermission)
        ? Object.assign({}, request.timingPermission, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() })
        : {
            id: (request && request.entityId) ? request.entityId : String(requestId).replace(/^ar_/, ''),
            caseTitle: 'پرونده مجوز دوره کارآموزی',
            caseDescription: '',
            school: '',
            managerName: '',
            items: updatedItems,
            updatedAt: DateUtils.nowTimestamp(),
          });
    _rememberTimingOutboxEntry(requestId, userId, tpSnapshotApprove, 'approve');
    Actions._logApproval(requestId, 'approve', currentStage, newStage, userId, '', comment || '');
    Actions.showToast('مجوز تأیید شد', 'success');
    return true;
  },

  rejectTimingPermissionItem(requestId, itemId, userId, comment) {
    var access = Actions.canActOnTimingPermissionItem(requestId, itemId, userId);
    if (!access.canAct) {
      Actions.showToast(access.reason || 'عدم دسترسی به این مجوز', 'error');
      return null;
    }
    var request = _list('approvalRequests').find(function (ar) { return String(ar.id) === String(requestId); });
    var tp = _list('timingPermissions').find(function (t) { return String(t.id) === String(request && request.entityId); })
      || (request && request.timingPermission) || null;
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    var item = items.find(function (it) { return String(it.id) === String(itemId); });
    var workflow = Object.assign({}, (item && item.workflow) || {});
    var currentStage = Number(workflow.currentStage || (item && item.currentStage) || 1);
    var stageDecisions = Object.assign({}, workflow.stageDecisions || {
      '1': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' },
      '2': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' },
      '3': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' }
    });
    stageDecisions[String(currentStage)] = Object.assign({}, stageDecisions[String(currentStage)], {
      status: 'rejected', decidedAt: DateUtils.nowTimestamp(), comment: comment || ''
    });
    var updatedWorkflow = Object.assign({}, workflow, {
      state: 'rejected_at_any_stage', locked: true, finalDecision: 'rejected',
      stageDecisions: stageDecisions, lastActionAt: DateUtils.nowTimestamp(), lastActionBy: userId
    });
    var updatedItems = items.map(function (it) {
      return String(it.id) !== String(itemId) ? it : Object.assign({}, it, {
        state: 'rejected_at_any_stage', isLocked: true, workflow: updatedWorkflow, updatedAt: DateUtils.nowTimestamp()
      });
    });
    if (tp) {
      var updatedTpsR = _list('timingPermissions').map(function (t) {
        return String(t.id) !== String(tp.id) ? t : Object.assign({}, t, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() });
      });
      Store.update(function () { return { timingPermissions: updatedTpsR }; });
    }
    Store.persist('timingPermissions', 'reject-item', { requestId: requestId, itemId: itemId, comment: comment || '' }).then(function () {
      refreshTimingPermissionModels({ force: true });
    });
    var tpSnapshotReject = tp
      ? Object.assign({}, tp, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() })
      : ((request && request.timingPermission)
        ? Object.assign({}, request.timingPermission, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() })
        : {
            id: (request && request.entityId) ? request.entityId : String(requestId).replace(/^ar_/, ''),
            caseTitle: 'پرونده مجوز دوره کارآموزی',
            caseDescription: '',
            school: '',
            managerName: '',
            items: updatedItems,
            updatedAt: DateUtils.nowTimestamp(),
          });
    _rememberTimingOutboxEntry(requestId, userId, tpSnapshotReject, 'reject');
    Actions._logApproval(requestId, 'reject', currentStage, -1, userId, '', comment || '');
    Actions.showToast('مجوز رد شد', 'error');
    return true;
  },

  returnTimingPermissionItem(requestId, itemId, userId, comment) {
    var access = Actions.canActOnTimingPermissionItem(requestId, itemId, userId);
    if (!access.canAct) {
      Actions.showToast(access.reason || 'عدم دسترسی به این مجوز', 'error');
      return null;
    }
    var request = _list('approvalRequests').find(function (ar) { return String(ar.id) === String(requestId); });
    var tp = _list('timingPermissions').find(function (t) { return String(t.id) === String(request && request.entityId); })
      || (request && request.timingPermission) || null;
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    var item = items.find(function (it) { return String(it.id) === String(itemId); });
    var workflow = Object.assign({}, (item && item.workflow) || {});
    var currentStage = Number(workflow.currentStage || (item && item.currentStage) || 1);
    // Stage 1 → return to manager; Stage N>1 → return to previous expert (stage N-1)
    var isReturnToManager = currentStage <= 1;
    var newStage = isReturnToManager ? 1 : (currentStage - 1);
    var newState = isReturnToManager ? 'needs_manager_correction' : ('needs_correction_stage_' + newStage);
    var stageDecisions = Object.assign({}, workflow.stageDecisions || {
      '1': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' },
      '2': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' },
      '3': { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' }
    });
    stageDecisions[String(currentStage)] = Object.assign({}, stageDecisions[String(currentStage)], {
      status: 'returned', decidedAt: DateUtils.nowTimestamp(), comment: comment || ''
    });
    if (!isReturnToManager) {
      stageDecisions[String(newStage)] = Object.assign({}, stageDecisions[String(newStage)], { status: 'pending' });
    }
    var updatedWorkflow = Object.assign({}, workflow, {
      currentStage: newStage, state: newState, locked: false, finalDecision: null,
      stageDecisions: stageDecisions, lastActionAt: DateUtils.nowTimestamp(), lastActionBy: userId
    });
    var updatedItems = items.map(function (it) {
      return String(it.id) !== String(itemId) ? it : Object.assign({}, it, {
        state: newState, currentStage: newStage, isLocked: false, workflow: updatedWorkflow, updatedAt: DateUtils.nowTimestamp()
      });
    });
    if (tp) {
      var updatedTpsRet = _list('timingPermissions').map(function (t) {
        return String(t.id) !== String(tp.id) ? t : Object.assign({}, t, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() });
      });
      Store.update(function () { return { timingPermissions: updatedTpsRet }; });
    }
    Store.persist('timingPermissions', 'return-item', { requestId: requestId, itemId: itemId, comment: comment || '' }).then(function () {
      refreshTimingPermissionModels({ force: true });
    });
    var tpSnapshotReturn = tp
      ? Object.assign({}, tp, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() })
      : ((request && request.timingPermission)
        ? Object.assign({}, request.timingPermission, { items: updatedItems, updatedAt: DateUtils.nowTimestamp() })
        : {
            id: (request && request.entityId) ? request.entityId : String(requestId).replace(/^ar_/, ''),
            caseTitle: 'پرونده مجوز دوره کارآموزی',
            caseDescription: '',
            school: '',
            managerName: '',
            items: updatedItems,
            updatedAt: DateUtils.nowTimestamp(),
          });
    _rememberTimingOutboxEntry(requestId, userId, tpSnapshotReturn, 'return');
    Actions._logApproval(requestId, 'return', currentStage, newStage, userId, '', comment || '');
    Actions.showToast('مجوز جهت اصلاح بازگردانده شد', 'warning');
    return true;
  },

  approveAtLevel(requestId, userId, comment) {
    var users = Store.get().users || SEED_USERS;
    var source = _list('approvalRequests').find(function (ar) { return ar.id === requestId; });
    var writeDeny = _denyStaffWrite(_writeRouteForApprovalRequest(source));
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    if (!source) {
      Actions.showToast('درخواست یافت نشد', 'error');
      return null;
    }
    var sourceLevel = source.levels[source.currentLevel];
    if (!sourceLevel || String(sourceLevel.userId) !== String(userId)) {
      Actions.showToast('شما مجاز به انجام این اقدام نیستید', 'error');
      return null;
    }
    if (!(source.status === 'in_progress' || source.status === 'returned')) {
      Actions.showToast('این درخواست در وضعیت قابل اقدام نیست', 'error');
      return null;
    }

    var result = null;
    const updated = _list('approvalRequests').map(function (ar) {
      if (ar.id !== requestId) return ar;
      var cur = ar.currentLevel;
      var levels = ar.levels.map(function (l) { return Object.assign({}, l); });
      levels[cur] = Object.assign({}, levels[cur], { status: 'approved', decidedAt: DateUtils.nowTimestamp(), comment: comment || '' });
      var nextLevel = cur + 1;
      var isLast = nextLevel >= levels.length;
      if (!isLast) {
        levels[nextLevel] = Object.assign({}, levels[nextLevel], { status: 'pending', assignedAt: DateUtils.nowTimestamp() });
      }
      result = Object.assign({}, ar, {
        levels: levels,
        currentLevel: isLast ? cur : nextLevel,
        status: isLast ? 'approved' : 'in_progress',
        updatedAt: DateUtils.nowTimestamp()
      });
      return result;
    });
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    if (result) {
      var approvedLevel = result.currentLevel;
      if (result.status === 'approved') approvedLevel = result.levels.length - 1;
      else approvedLevel = result.currentLevel - 1;
      Actions._logApproval(requestId, 'approve', approvedLevel, result.status === 'approved' ? approvedLevel : approvedLevel + 1, userId, '', comment || '');
      if (result.status !== 'approved' && result.levels[result.currentLevel]) {
        Actions._notify(result.levels[result.currentLevel].userId, 'approval_pending', 'درخواست جدیدی برای بررسی ارسال شده است', requestId);
      }
    }
    Actions.showToast('تایید و ارسال به سطح بعدی انجام شد');
    return result;
  },

  rejectAtLevel(requestId, userId, comment) {
    var users = Store.get().users || SEED_USERS;
    var source = _list('approvalRequests').find(function (ar) { return ar.id === requestId; });
    var writeDeny = _denyStaffWrite(_writeRouteForApprovalRequest(source));
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    if (!source) {
      Actions.showToast('درخواست یافت نشد', 'error');
      return null;
    }
    var sourceLevel = source.levels[source.currentLevel];
    if (!sourceLevel || String(sourceLevel.userId) !== String(userId)) {
      Actions.showToast('شما مجاز به انجام این اقدام نیستید', 'error');
      return null;
    }
    if (!(source.status === 'in_progress' || source.status === 'returned')) {
      Actions.showToast('این درخواست در وضعیت قابل اقدام نیست', 'error');
      return null;
    }

    const updated = _list('approvalRequests').map(function (ar) {
      if (ar.id !== requestId) return ar;
      var cur = ar.currentLevel;
      var levels = ar.levels.map(function (l) { return Object.assign({}, l); });
      levels[cur] = Object.assign({}, levels[cur], { status: 'rejected', decidedAt: DateUtils.nowTimestamp(), comment: comment || '' });
      return Object.assign({}, ar, { levels: levels, status: 'rejected', updatedAt: DateUtils.nowTimestamp() });
    });
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    var ar = updated.find(function (a) { return a.id === requestId; });
    if (ar) {
      Actions._logApproval(requestId, 'reject', ar.currentLevel, -1, userId, '', comment || '');
      Actions._notify(ar.createdBy, 'rejected', 'درخواست شما رد شد: ' + (comment || ''), requestId);
    }
    Actions.showToast('درخواست رد شد', 'error');
  },

  returnForCorrection(requestId, userId, comment) {
    var users = Store.get().users || SEED_USERS;
    var source = _list('approvalRequests').find(function (ar) { return ar.id === requestId; });
    var writeDeny = _denyStaffWrite(_writeRouteForApprovalRequest(source));
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    if (!source) {
      Actions.showToast('درخواست یافت نشد', 'error');
      return null;
    }
    if (!Array.isArray(source.levels) || !source.levels.length) {
      Actions.showToast('این درخواست از طریق سامانه مرکزی مدیریت می‌شود', 'info');
      return null;
    }
    var sourceLevel = source.levels[source.currentLevel];
    if (!sourceLevel || String(sourceLevel.userId) !== String(userId)) {
      Actions.showToast('شما مجاز به انجام این اقدام نیستید', 'error');
      return null;
    }
    if (!(source.status === 'in_progress' || source.status === 'returned')) {
      Actions.showToast('این درخواست در وضعیت قابل اقدام نیست', 'error');
      return null;
    }

    const updated = _list('approvalRequests').map(function (ar) {
      if (ar.id !== requestId) return ar;
      var cur = ar.currentLevel;
      var levels = ar.levels.map(function (l, i) {
        if (i === cur) return Object.assign({}, l, { status: 'returned', decidedAt: DateUtils.nowTimestamp(), comment: comment || '' });
        if (i < cur) return Object.assign({}, l, { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' });
        return l;
      });
      levels[0] = Object.assign({}, levels[0], { status: 'pending', assignedAt: DateUtils.nowTimestamp() });
      return Object.assign({}, ar, { levels: levels, currentLevel: 0, status: 'returned', updatedAt: DateUtils.nowTimestamp() });
    });
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    var ar = updated.find(function (a) { return a.id === requestId; });
    if (ar) {
      Actions._logApproval(requestId, 'return', ar.currentLevel, 0, userId, '', comment || '');
      Actions._notify(ar.createdBy, 'returned', 'درخواست شما جهت اصلاح بازگردانده شد: ' + (comment || ''), requestId);
    }
    Actions.showToast('درخواست جهت اصلاح بازگردانده شد', 'warning');
  },

  recallFromLevel(requestId, userId) {
    var users = Store.get().users || SEED_USERS;
    var source = _list('approvalRequests').find(function (ar) { return ar.id === requestId; });
    var writeDeny = _denyStaffWrite(_writeRouteForApprovalRequest(source));
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return { success: false, reason: writeDeny }; }
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return { success: false, reason: 'عدم تطابق شناسه کاربر' };
    }
    var ars = _list('approvalRequests');
    var ar = ars.find(function (a) { return a.id === requestId; });
    if (!ar) return { success: false, reason: 'درخواست یافت نشد' };
    var cur = ar.currentLevel;
    if (cur <= 0) {
      Actions.showToast('بازگردانی ممکن نیست — سطح قبلی وجود ندارد', 'error');
      return { success: false, reason: 'سطح قبلی وجود ندارد' };
    }
    var prevLevelData = ar.levels[cur - 1];
    if (!prevLevelData || String(prevLevelData.userId) !== String(userId) || prevLevelData.status !== 'approved') {
      Actions.showToast('شما مجاز به بازگردانی این درخواست نیستید', 'error');
      return { success: false, reason: 'عدم دسترسی' };
    }
    var currentLevelData = ar.levels[cur];
    if (currentLevelData.viewedAt) {
      Actions._logApproval(requestId, 'recall_failed', cur, cur, userId, '', 'گیرنده مشاهده کرده - بازگردانی ممکن نیست');
      Actions.showToast('بازگردانی ممکن نیست — گیرنده قبلا مشاهده کرده است', 'error');
      return { success: false, reason: 'گیرنده قبلا مشاهده کرده است' };
    }
    var prevLevel = cur - 1;
    const updated = ars.map(function (a) {
      if (a.id !== requestId) return a;
      var levels = a.levels.map(function (l) { return Object.assign({}, l); });
      levels[cur] = Object.assign({}, levels[cur], { status: 'waiting', assignedAt: null, viewedAt: null });
      levels[prevLevel] = Object.assign({}, levels[prevLevel], { status: 'pending', decidedAt: null, comment: '' });
      return Object.assign({}, a, { levels: levels, currentLevel: prevLevel, updatedAt: DateUtils.nowTimestamp() });
    });
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    Actions._logApproval(requestId, 'recall', cur, prevLevel, userId, '', '');
    Actions._notify(ar.levels[prevLevel].userId, 'recall_success', 'درخواست با موفقیت بازگردانده شد', requestId);
    Actions.showToast('بازگردانی با موفقیت انجام شد');
    return { success: true };
  },

  resubmitApproval(requestId, userId) {
    var users = Store.get().users || SEED_USERS;
    var source = _list('approvalRequests').find(function (ar) { return ar.id === requestId; });
    var writeDeny = _denyStaffWrite(_writeRouteForApprovalRequest(source));
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var source = _list('approvalRequests').find(function (ar) { return ar.id === requestId; });
    if (!source) {
      Actions.showToast('درخواست یافت نشد', 'error');
      return null;
    }
    if (String(source.createdBy) !== String(userId)) {
      Actions.showToast('شما مجاز به ارسال مجدد این درخواست نیستید', 'error');
      return null;
    }
    if (source.status !== 'returned') {
      Actions.showToast('درخواست در وضعیت بازگشت‌داده‌شده نیست', 'error');
      return null;
    }

    const updated = _list('approvalRequests').map(function (ar) {
      if (ar.id !== requestId) return ar;
      var levels = ar.levels.map(function (l, i) {
        return Object.assign({}, l, {
          status: i === 0 ? 'approved' : i === 1 ? 'pending' : 'waiting',
          viewedAt: null,
          decidedAt: i === 0 ? DateUtils.nowTimestamp() : null,
          comment: '',
          assignedAt: i <= 1 ? DateUtils.nowTimestamp() : null
        });
      });
      return Object.assign({}, ar, { levels: levels, currentLevel: 1, status: 'in_progress', updatedAt: DateUtils.nowTimestamp() });
    });
    Store.update(function () { return { approvalRequests: updated }; });
    Store.persist('approvalRequests', 'update', updated);
    Actions._logApproval(requestId, 'resubmit', 0, 1, userId, '', '');
    var ar = updated.find(function (a) { return a.id === requestId; });
    if (ar && ar.levels[1]) {
      Actions._notify(ar.levels[1].userId, 'approval_pending', 'درخواست اصلاح‌شده مجددا ارسال شد', requestId);
    }
    Actions.showToast('درخواست مجددا ارسال شد');
  },

  _logApproval(requestId, action, fromLevel, toLevel, actorId, actorRole, comment) {
    var users = Store.get().users || SEED_USERS;
    var actor = _findUserById(users, actorId);
    var entry = {
      id: 'ah_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      requestId: requestId,
      action: action,
      fromLevel: fromLevel,
      toLevel: toLevel,
      actorId: actorId,
      actorRole: actorRole,
      // Organizational address of the actor — who acted and from where
      actorPath: actor ? (actor.path || actor.regionPath || actor.provincePath || null) : null,
      actorProvincePath: actor ? (actor.provincePath || null) : null,
      actorRegionPath: actor ? (actor.regionPath || null) : null,
      comment: comment,
      timestamp: DateUtils.nowTimestamp()
    };
    const updated = [..._list('approvalHistory'), entry];
    Store.update(function () { return { approvalHistory: updated }; });
    Store.persist('approvalHistory', 'update', updated);
  },

  _notify(recipientId, type, message, relatedId) {
    if (!recipientId) return;
    var normalizedMessage = typeof message === 'string' ? message : String(message || 'اعلان جدید');
    var ntf = {
      id: 'ntf_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      recipientId: recipientId,
      type: type,
      message: normalizedMessage,
      relatedId: relatedId,
      isRead: false,
      createdAt: DateUtils.nowTimestamp()
    };
    const updated = [..._list('notifications'), ntf];
    Store.update(function () { return { notifications: updated }; });
    Store.persist('notifications', 'update', updated);

    var currentUserId = _getCurrentUserId();
    if (currentUserId && String(currentUserId) === String(recipientId)) {
      var toastTypeByNotif = {
        rejected: 'error',
        recall_failed: 'error',
        sla_warning: 'warning',
        returned: 'warning',
        location_correction: 'warning',
        location_returned: 'warning',
        location_rejected: 'error',
        approval_pending: 'info',
        location_approved: 'success',
        location_assigned: 'success',
        guest_assigned: 'success',
        recall_success: 'success',
        class_assigned: 'success'
      };
      Actions.showToast('اعلان جدید: ' + normalizedMessage, toastTypeByNotif[type] || 'info', { mirrorToNotifications: false });
    }
  },

  markNotificationRead(notifId) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var notification = _list('notifications').find(function (n) { return n.id === notifId; });
    if (!notification) return false;
    if (!actor || String(notification.recipientId || '') !== String(actor.id)) {
      _denyAccess('شما فقط می‌توانید اعلان‌های خودتان را علامت‌گذاری کنید');
      return false;
    }
    const updated = _list('notifications').map(function (n) {
      return n.id === notifId ? Object.assign({}, n, { isRead: true }) : n;
    });
    Store.update(function () { return { notifications: updated }; });
    Store.persist('notifications', 'update', updated);
    return true;
  },

  markAllNotificationsRead(userId) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    if (!actor) {
      _denyAccess('کاربر اعلان‌ها شناسایی نشد');
      return false;
    }
    if (userId != null && String(actor.id) !== String(userId)) {
      _denyAccess('شما فقط می‌توانید اعلان‌های خودتان را علامت‌گذاری کنید');
      return false;
    }
    var hasUnread = _list('notifications').some(function (n) {
      return String(n.recipientId || '') === String(actor.id) && !n.isRead;
    });
    if (!hasUnread) return true;
    var updated = _list('notifications').map(function (n) {
      if (String(n.recipientId || '') !== String(actor.id)) return n;
      if (n.isRead) return n;
      return Object.assign({}, n, { isRead: true });
    });
    Store.update(function () { return { notifications: updated }; });
    Store.persist('notifications', 'update', updated);
    return true;
  },

  checkSlaWarnings() {
    var ars = _list('approvalRequests').filter(function (ar) { return ar.status === 'in_progress'; });
    var notifications = _list('notifications');
    ars.forEach(function (ar) {
      var curLevel = Array.isArray(ar.levels) ? ar.levels[ar.currentLevel] : null;
      if (!curLevel || !curLevel.assignedAt) return;
      var slaHours = SLA_HOURS[ar.type] || 48;
      var elapsed = DateUtils.hoursElapsedSince(curLevel.assignedAt);
      if (elapsed >= slaHours) {
        var alreadyWarned = notifications.some(function (n) {
          return n.relatedId === ar.id && n.type === 'sla_warning' && n.recipientId === curLevel.userId;
        });
        if (!alreadyWarned) {
          Actions._notify(curLevel.userId, 'sla_warning', 'مهلت بررسی درخواست به پایان رسیده است', ar.id);
        }
      }
    });
  },

  /** پس از ریست HQ یا draft شدن پرونده، ردیف‌های کهنهٔ صندوق خروجی را از localStorage حذف می‌کند. */
  pruneStaleTimingOutboxCache() {
    return _pruneStaleTimingOutboxCache();
  },

  // ===================== GUEST REQUESTS =====================

  submitGuestRequest(data, userId) {
    var writeDeny = _denyStaffWrite("requests");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var student = _findStudentById(users, data.studentId) || _findStudentById(users, userId);
    if (!student) {
      Actions.showToast('Student not found', 'error');
      return null;
    }
    if (String(student.id) !== String(userId)) {
      Actions.showToast('Access denied', 'error');
      return null;
    }

    var destManager = _findManagerByScope(users, data.destSchool, data.destProvince, data.destRegion);
    var sourceSchool = student.school || data.sourceSchool || '';
    var sourceRegion = student.region || data.sourceRegion || '';
    var sourceProvince = student.province || data.sourceProvince || '';
    var destSchool = destManager ? (destManager.school || data.destSchool || '') : (data.destSchool || '');
    var destRegion = destManager ? (destManager.region || data.destRegion || '') : (data.destRegion || '');
    var destProvince = destManager ? (destManager.province || data.destProvince || '') : (data.destProvince || '');
    if (!_norm(destSchool)) {
      Actions.showToast('Invalid destination school', 'error');
      return null;
    }
    var routeType = _eq(sourceProvince, destProvince) ? 'intra_province' : 'inter_province';

    var gr = {
      id: 'gr_' + Date.now(),
      studentId: student.id,
      studentName: student.name || data.studentName,
      nationalId: student.nationalId || data.nationalId,
      grade: student.grade || data.grade,
      major: student.major || data.major,
      sourceSchool: sourceSchool,
      sourceRegion: sourceRegion,
      sourceProvince: sourceProvince,
      destSchool: destSchool,
      destRegion: destRegion,
      destProvince: destProvince,
      reason: data.reason,
      duration: data.duration,
      routeType: routeType,
      trackingCode: 'GR-' + Math.random().toString(36).substring(2, 10).toUpperCase(),
      status: 'in_progress',
      approvalRequestId: null,
      createdAt: DateUtils.nowTimestamp(),
      updatedAt: DateUtils.nowTimestamp()
    };
    var grUpdated = [..._list('guestRequests'), gr];
    Store.update(function () { return { guestRequests: grUpdated }; });
    Store.persist('guestRequests', 'update', grUpdated);
    var levels = Actions._buildGuestRequestLevels(routeType, {
      sourceSchool: sourceSchool,
      sourceRegion: sourceRegion,
      sourceProvince: sourceProvince,
      destSchool: destSchool,
      destRegion: destRegion,
      destProvince: destProvince
    });
    var ar = Actions.createApprovalRequest('guest_request', gr.id, levels, userId);
    var grLinked = grUpdated.map(function (g) {
      return g.id === gr.id ? Object.assign({}, g, { approvalRequestId: ar.id }) : g;
    });
    Store.update(function () { return { guestRequests: grLinked }; });
    Store.persist('guestRequests', 'update', grLinked);
    Actions.presentActionFeedback({
      mode: 'page',
      type: 'success',
      icon: 'transfer_within_a_station',
      actionKindLabel: 'ثبت درخواست مهمان',
      title: 'درخواست مهمان با موفقیت ثبت شد',
      message: 'درخواست شما وارد فرایند تایید شد و کد رهگیری برای پیگیری صادر گردید.',
      description: 'وضعیت درخواست را می‌توانید از همین سامانه و بخش درخواست‌های مهمان پیگیری کنید.',
      meta: [
        { label: 'کد رهگیری', value: gr.trackingCode },
        { label: 'نوع مسیر', value: routeType === 'inter_province' ? 'خارج استان' : 'داخل استان' },
        { label: 'مدرسه مقصد', value: gr.destSchool }
      ],
      nextSteps: [
        'بررسی سطح اول توسط مدیر مبدا انجام می‌شود.',
        'پس از هر تغییر وضعیت، اعلان برای شما ارسال می‌شود.',
        'در صورت بازگشت جهت اصلاح، امکان ارسال مجدد وجود دارد.'
      ],
      fromRoute: 'guest-request',
      backRoute: 'guest-request',
      nextRoute: 'guest-request',
      primaryLabel: 'مشاهده درخواست‌ها',
      secondaryLabel: 'بازگشت به فرم'
    });
    return gr;
  },

  _buildGuestRequestLevels(routeType, data) {
    var users = Store.get().users || SEED_USERS;
    var originManager = _findManagerByScope(users, data.sourceSchool, data.sourceProvince, data.sourceRegion);
    var originRegion = _findRegionExpertByScope(users, data.sourceProvince, data.sourceRegion);
    var originProvince = _findProvinceExpertByScope(users, data.sourceProvince);
    var destProvince = _findProvinceExpertByScope(users, data.destProvince);
    var destRegion = _findRegionExpertByScope(users, data.destProvince, data.destRegion);
    var destManager = _findManagerByScope(users, data.destSchool, data.destProvince, data.destRegion);
    var levels = [
      { role: 'manager', userId: originManager ? originManager.id : null, label: 'مدیر مدرسه مبدا' },
      { role: 'region_expert', userId: originRegion ? originRegion.id : null, label: 'کارشناس منطقه مبدا' }
    ];
    if (routeType === 'inter_province') {
      levels.push(
        { role: 'province_expert', userId: originProvince ? originProvince.id : null, label: 'کارشناس استان مبدا' },
        { role: 'province_expert', userId: destProvince ? destProvince.id : null, label: 'کارشناس استان مقصد' }
      );
    }
    levels.push(
      { role: 'region_expert', userId: destRegion ? destRegion.id : null, label: 'کارشناس منطقه مقصد' },
      { role: 'manager', userId: destManager ? destManager.id : null, label: 'مدیر مدرسه مقصد' }
    );
    return levels;
  },

  updateGuestRequestStatus(grId, status) {
    var writeDeny = _denyStaffWrite("requests");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    const updated = _list('guestRequests').map(function (g) {
      return g.id === grId ? Object.assign({}, g, { status: status, updatedAt: DateUtils.nowTimestamp() }) : g;
    });
    Store.update(function () { return { guestRequests: updated }; });
    Store.persist('guestRequests', 'update', updated);
  },

  withdrawGuestRequest(grId, userId, reason) {
    var gr = _list('guestRequests').find(function (g) { return g.id === grId; });
    if (!gr) return;
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return false;
    }
    if (String(gr.studentId) !== String(userId)) {
      _denyAccess('شما فقط می‌توانید درخواست مهمان خودتان را لغو کنید');
      return false;
    }
    Actions.updateGuestRequestStatus(grId, 'cancelled');
    if (gr.approvalRequestId) {
      const updated = _list('approvalRequests').map(function (ar) {
        return ar.id === gr.approvalRequestId ? Object.assign({}, ar, { status: 'cancelled', updatedAt: DateUtils.nowTimestamp() }) : ar;
      });
      Store.update(function () { return { approvalRequests: updated }; });
      Store.persist('approvalRequests', 'update', updated);
      Actions._logApproval(gr.approvalRequestId, 'cancel', -1, -1, userId, '', reason || '');
    }
    Actions.showToast('درخواست مهمان لغو شد');
    return true;
  },

  // ===================== TIMING PERMISSIONS =====================

  submitTimingPermission(data, userId) {
    var writeDeny = _denyStaffWrite("timing-permission");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var manager = _findUserById(users, userId);
    if (!manager || manager.role !== ROLES.MANAGER) {
      manager = _findUserById(users, data.managerId);
    }
    if (!manager || manager.role !== ROLES.MANAGER) {
      Actions.showToast('Access denied', 'error');
      return null;
    }
    var currentActor = _getCurrentActor(users);
    if (!currentActor || String(currentActor.id) !== String(manager.id)) {
      _denyAccess('فقط مدیر صاحب درخواست می‌تواند مجوز زمان‌بندی ثبت کند');
      return null;
    }

    var isDraft = data.submitMode === 'draft';
    var isSummerOutside = data.periodType === 'summer' && data.locationScope === 'outside_school';

    // Helper to build levels for approval workflow
    function _buildLevels(province, region, provincePath, regionPath) {
      var re = _findRegionExpertByScope(users, province, region, provincePath, regionPath);
      var pe = _findProvinceExpertByScope(users, province, provincePath);
      var hq = _findHqExpert(users);
      return [
        { role: 'region_expert',   userId: re  ? re.id  : null, label: 'کارشناس منطقه', path: re  ? (re.path  || re.regionPath   || re.provincePath || null) : null },
        { role: 'province_expert', userId: pe  ? pe.id  : null, label: 'کارشناس استان',  path: pe  ? (pe.path || pe.provincePath || null) : null },
        { role: 'hq',              userId: hq  ? hq.id  : null, label: 'کارشناس ستاد',  path: hq  ? (hq.path || null) : null }
      ];
    }

    // Build the single-record payload the create/update gateway expects (one record, not the whole list)
    function _buildGatewayRecord(tp) {
      return {
        id: tp.id,
        timingPermissionId: tp.id,
        submitMode: isDraft ? 'draft' : 'submit',
        managerId: tp.managerId,
        managerRowId: manager.row_id || null,
        managerName: tp.managerName,
        school: tp.school,
        region: tp.region,
        province: tp.province,
        sourcePath: manager.path || manager._orgPath || manager.orgPath || manager.regionPath || manager.provincePath || manager.provinceId || null,
        sourceProvincePath: manager.provincePath || manager.provinceId || null,
        sourceRegionPath: manager.regionPath || manager.regionId || null,
        periodType: tp.periodType,
        locationScope: tp.locationScope,
        academicYear: tp.academicYear || '',
        majorBranch: tp.majorBranch || '',
        grade: tp.grade || '',
        major: tp.major || '',
        courseHours: tp.courseHours || null,
        operationalPlan: tp.operationalPlan || {},
        caseTitle: tp.caseTitle || '',
        caseDescription: tp.caseDescription || '',
        items: Array.isArray(tp.items) ? tp.items : [],
        approvalRequestId: tp.approvalRequestId || null
      };
    }

    // UPDATE existing timing permission (draft edit or resubmit)
    if (data.id) {
      var existing = _list('timingPermissions').find(function (t) { return String(t.id) === String(data.id); });
      if (!existing) {
        Actions.showToast('پرونده مجوز یافت نشد', 'error');
        return null;
      }
      var newStatus = isDraft ? 'draft' : (isSummerOutside ? 'registered' : 'in_progress');
      var mergedItems = (Array.isArray(data.items) && data.items.length ? data.items : (existing.items || []));
      // When manager resubmits (not draft), reset needs_manager_correction items back to pending_stage_1
      if (!isDraft) {
        mergedItems = mergedItems.map(function (item) {
          var itemState = String((item.workflow && item.workflow.state) || item.state || '');
          if (itemState !== 'needs_manager_correction') return item;
          var updatedWorkflow = Object.assign({}, item.workflow || {}, {
            state: 'pending_stage_1',
            currentStage: 1,
            locked: false,
            finalDecision: null
          });
          return Object.assign({}, item, { workflow: updatedWorkflow, state: 'pending_stage_1' });
        });
      }
      var updatedTp = Object.assign({}, existing, {
        managerId: manager.id,
        managerName: manager.name || data.managerName || existing.managerName,
        school: manager.school || data.school || existing.school,
        region: manager.region || data.region || existing.region,
        province: manager.province || data.province || existing.province,
        periodType: data.periodType || existing.periodType,
        locationScope: data.locationScope || existing.locationScope,
        academicYear: data.academicYear || existing.academicYear || '',
        major: data.major || existing.major || '',
        majorBranch: data.majorBranch || existing.majorBranch || '',
        grade: data.grade || existing.grade || '',
        courseHours: data.courseHours || existing.courseHours || null,
        operationalPlan: data.operationalPlan || existing.operationalPlan || {},
        caseTitle: data.caseTitle || existing.caseTitle || '',
        caseDescription: data.caseDescription || existing.caseDescription || '',
        items: mergedItems,
        status: newStatus,
        updatedAt: DateUtils.nowTimestamp()
      });
      var allTps = _list('timingPermissions').map(function (t) {
        return String(t.id) === String(data.id) ? updatedTp : t;
      });
      // Trigger backend update gateway (fr.update.js); refresh after PUT completes.
      Store.persist('timingPermissions', 'update', _buildGatewayRecord(updatedTp)).then(function () {
        refreshModel('timingPermissions');
      });
      Store.update(function () { return { timingPermissions: allTps }; });
      // Create approval request only when first-time submitting a previously drafted case
      if (!isDraft && !isSummerOutside && !existing.approvalRequestId) {
        var arNew = Actions.createApprovalRequest('timing_permission', updatedTp.id, _buildLevels(updatedTp.province, updatedTp.region, manager.provincePath, manager.regionPath), manager.id);
        var tpLinkedUp = _list('timingPermissions').map(function (t) {
          return String(t.id) === updatedTp.id ? Object.assign({}, t, { approvalRequestId: arNew.id }) : t;
        });
        Store.update(function () { return { timingPermissions: tpLinkedUp }; });
      }
      if (isDraft) {
        Actions.showToast('پیش‌نویس پرونده ذخیره شد', 'success');
      } else {
        // Notify region expert if any items were just resubmitted from needs_manager_correction
        var hadManagerCorrectionItems = (Array.isArray(existing.items) ? existing.items : []).some(function (item) {
          return String((item.workflow && item.workflow.state) || item.state || '') === 'needs_manager_correction';
        });
        if (hadManagerCorrectionItems && existing.approvalRequestId) {
          var resubmitAr = _list('approvalRequests').find(function (a) { return a.id === existing.approvalRequestId; });
          if (resubmitAr && resubmitAr.levels && resubmitAr.levels[0]) {
            Actions._notify(resubmitAr.levels[0].userId, 'approval_pending', 'مجوز اصلاح‌شده توسط مدیر مجدداً ارسال شد', existing.approvalRequestId);
          }
        }
        Actions.showToast('پرونده مجوز با موفقیت ارسال شد', 'success');
      }
      return updatedTp;
    }

    // CREATE new timing permission
    var tp = {
      id: 'tp_' + Date.now(),
      managerId: manager.id,
      managerName: manager.name || data.managerName,
      school: manager.school || data.school,
      region: manager.region || data.region,
      province: manager.province || data.province,
      periodType: data.periodType,
      locationScope: data.locationScope,
      academicYear: data.academicYear || '',
      major: data.major || '',
      majorBranch: data.majorBranch || '',
      grade: data.grade || '',
      courseHours: data.courseHours || (data.operationalPlan && data.operationalPlan.totalHours) || null,
      operationalPlan: data.operationalPlan || {},
      caseTitle: data.caseTitle || '',
      caseDescription: data.caseDescription || '',
      items: Array.isArray(data.items) ? data.items : [],
      authCode: null,
      status: isDraft ? 'draft' : (isSummerOutside ? 'registered' : 'in_progress'),
      approvalRequestId: null,
      createdAt: DateUtils.nowTimestamp(),
      updatedAt: DateUtils.nowTimestamp()
    };

    if (isSummerOutside) {
      var tpList1 = [..._list('timingPermissions'), tp];
      Store.update(function () { return { timingPermissions: tpList1 }; });
      // Trigger backend create gateway (fr.create.js); refresh after POST completes
      Store.persist('timingPermissions', 'create', _buildGatewayRecord(tp)).then(function () {
        refreshModel('timingPermissions');
      });
      if (!isDraft) {
        Actions.presentActionFeedback({
          mode: 'page', type: 'success', icon: 'event_available',
          actionKindLabel: 'ثبت پرونده مجوز', title: 'پرونده مجوز دوره کارآموزی ثبت شد',
          message: 'با توجه به انتخاب دوره تابستان و محل اجرای خارج از هنرستان، این پرونده مستقیم ثبت شد و نیاز به تایید چندمرحله‌ای ندارد.',
          meta: [
            { label: 'عنوان پرونده', value: tp.caseTitle || '-' },
            { label: 'مدرسه', value: tp.school || '-' },
            { label: 'تعداد مجوز', value: String(Array.isArray(tp.items) ? tp.items.length : 0) + ' مجوز' },
            { label: 'نوع دوره', value: (PERIOD_TYPES.find(function (p) { return p.value === tp.periodType; }) || {}).label || tp.periodType },
            { label: 'سال تحصیلی', value: tp.academicYear || '-' },
            { label: 'وضعیت', value: 'ثبت شده' }
          ],
          nextSteps: ['پرونده در لیست پرونده‌های مجوز ثبت شده است.', 'در صورت نیاز می‌توانید جزئیات را ویرایش یا مجددا ثبت کنید.'],
          fromRoute: 'timing-permission', backRoute: 'timing-permission', nextRoute: 'timing-permission',
          primaryLabel: 'مشاهده پرونده‌ها', secondaryLabel: 'بازگشت'
        });
      } else {
        Actions.showToast('پیش‌نویس پرونده ذخیره شد', 'success');
      }
      return tp;
    }

    var tpList2 = [..._list('timingPermissions'), tp];
    Store.update(function () { return { timingPermissions: tpList2 }; });
    // Trigger backend create gateway (fr.create.js); refresh after POST completes.
    // The 'create' action does not mirror to the localStorage snapshot, so the full list set by
    // Store.update above is preserved.
    Store.persist('timingPermissions', 'create', _buildGatewayRecord(tp)).then(function () {
      refreshModel('timingPermissions');
    });

    if (!isDraft) {
      var ar = Actions.createApprovalRequest('timing_permission', tp.id, _buildLevels(tp.province, tp.region, manager.provincePath, manager.regionPath), manager.id);
      var tpLinked = tpList2.map(function (t) {
        return t.id === tp.id ? Object.assign({}, t, { approvalRequestId: ar.id }) : t;
      });
      Store.update(function () { return { timingPermissions: tpLinked }; });
      Actions.presentActionFeedback({
        mode: 'page', type: 'success', icon: 'schedule_send',
        actionKindLabel: 'ثبت پرونده مجوز', title: 'پرونده مجوز دوره کارآموزی ارسال شد',
        message: 'پرونده شما با ' + String(Array.isArray(tp.items) ? tp.items.length : 0) + ' مجوز برای تایید کارشناسان منطقه، استان و ستاد ارسال شد.',
        meta: [
          { label: 'عنوان پرونده', value: tp.caseTitle || '-' },
          { label: 'مدرسه', value: tp.school || '-' },
          { label: 'تعداد مجوز', value: String(Array.isArray(tp.items) ? tp.items.length : 0) + ' مجوز' },
          { label: 'نوع دوره', value: (PERIOD_TYPES.find(function (p) { return p.value === tp.periodType; }) || {}).label || tp.periodType },
          { label: 'سال تحصیلی', value: tp.academicYear || '-' },
          { label: 'کد پرونده', value: tp.id }
        ],
        nextSteps: [
          'کارشناس منطقه ابتدا هر مجوز را جداگانه بررسی می‌کند.',
          'پس از تایید منطقه، هر مجوز به استان و سپس ستاد ارسال می‌شود.',
          'پس از تایید نهایی همه مجوزها، کد مجوز صادر خواهد شد.'
        ],
        fromRoute: 'timing-permission', backRoute: 'timing-permission', nextRoute: 'timing-permission',
        primaryLabel: 'مشاهده پرونده‌ها', secondaryLabel: 'بازگشت'
      });
    } else {
      Actions.showToast('پیش‌نویس پرونده ذخیره شد', 'success');
    }
    return tp;
  },

  generateTimingAuthCode(tpId) {
    var writeDeny = _denyStaffWrite("timing-approvals");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var timingPermission = _list('timingPermissions').find(function (item) { return item.id === tpId; });
    var approvalRequest = _list('approvalRequests').find(function (item) {
      return item.type === 'timing_permission' && String(item.entityId) === String(tpId);
    });
    if (!timingPermission || !approvalRequest || !actor || !_canActorGenerateTimingCode(actor, approvalRequest, timingPermission)) {
      _denyAccess('شما مجاز به صدور کد این مجوز نیستید');
      return null;
    }
    var code = 'AUTH-' + Math.random().toString(36).substring(2, 10).toUpperCase();
    const updated = _list('timingPermissions').map(function (t) {
      return t.id === tpId ? Object.assign({}, t, { authCode: code, status: 'approved', updatedAt: DateUtils.nowTimestamp() }) : t;
    });
    Store.update(function () { return { timingPermissions: updated }; });
    Store.persist('timingPermissions', 'update', updated);
    Actions.presentActionFeedback({
      mode: 'page',
      type: 'success',
      icon: 'verified_user',
      actionKindLabel: 'صدور کد مجوز',
      title: 'کد مجوز با موفقیت صادر شد',
      message: 'کد مجوز نهایی تولید و ثبت شد.',
      meta: [
        { label: 'کد مجوز', value: code },
        { label: 'شناسه درخواست', value: tpId }
      ],
      nextSteps: [
        'کد مجوز را برای ثبت نهایی فرآیند در اختیار مدیر مربوطه قرار دهید.',
        'در صورت نیاز، جزئیات پرونده از لیست مجوزها قابل مشاهده است.'
      ],
      fromRoute: 'timing-approvals',
      backRoute: 'timing-approvals',
      nextRoute: 'timing-approvals',
      primaryLabel: 'بازگشت به تاییدها',
      secondaryLabel: 'بستن'
    });
    return code;
  },

  cancelTimingPermission(tpId) {
    var writeDeny = _denyStaffWrite("timing-permission");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var tp = _list('timingPermissions').find(function (t) { return String(t.id) === String(tpId); });
    if (!tp) {
      Actions.showToast('پرونده مجوز زمان‌بندی یافت نشد', 'error');
      return null;
    }
    var updated = _list('timingPermissions').map(function (t) {
      return String(t.id) === String(tpId)
        ? Object.assign({}, t, { status: 'cancelled', updatedAt: DateUtils.nowTimestamp() })
        : t;
    });
    Store.update(function () { return { timingPermissions: updated }; });
    Store.persist('timingPermissions', 'cancel', { id: tpId }).then(function () {
      refreshModel('timingPermissions');
    });
    Actions.showToast('مجوز زمان‌بندی با موفقیت لغو شد', 'success');
    return tpId;
  },

  deleteTimingPermissionDraft(tpId, userId) {
    var writeDeny = _denyStaffWrite("timing-permission");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, userId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return false;
    }
    var tp = _list('timingPermissions').find(function (t) { return String(t.id) === String(tpId); });
    if (!tp) {
      Actions.showToast('پیش‌نویس یافت نشد', 'error');
      return false;
    }
    if (String(tp.managerId || '') !== String(userId || '')) {
      _denyAccess('فقط مدیر صاحب پیش‌نویس می‌تواند آن را حذف کند');
      return false;
    }
    if (String(tp.status || '') !== 'draft') {
      Actions.showToast('فقط پیش‌نویس‌ها قابل حذف هستند', 'error');
      return false;
    }
    var hasFlow = (tp.items || []).some(function (item) {
      return item && item.flowInstanceId;
    });
    if (hasFlow) {
      Actions.showToast('این پرونده فرایند فعال دارد و قابل حذف مستقیم نیست', 'error');
      return false;
    }

    var remaining = _list('timingPermissions').filter(function (t) {
      return String(t.id) !== String(tpId);
    });
    Store.update(function () { return { timingPermissions: remaining }; });
    Store.persist('timingPermissions', 'delete', { id: tpId }).then(function () {
      refreshModel('timingPermissions');
    }).catch(function () {
      refreshModel('timingPermissions');
    });
    Actions.showToast('پیش‌نویس حذف شد', 'success');
    return true;
  },

  // ===================== ENHANCED CERTIFICATE (Multi-Level) =====================

  issueCertificateWithApproval(studentId, courseId, createdByUserId) {
    var writeDeny = _denyStaffWrite("certificate-issue");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, createdByUserId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var scores = _list('scores');
    var student = users.find(function (u) { return u.id === studentId; });
    var score = scores.find(function (sc) { return sc.studentId === studentId && sc.courseId === courseId; });
    if (!student || !score) return null;
    var requestActor = createdByUserId ? _findUserById(users, createdByUserId) : null;
    var currentActor = _getCurrentActor(users);
    if (!requestActor || !currentActor || String(currentActor.id) !== String(requestActor.id) || requestActor.role !== ROLES.MANAGER) {
      _denyAccess('فقط مدیر مجاز می‌تواند گواهی را صادر و ارسال کند');
      return null;
    }
    if (!_canActorAccessStudent(requestActor, student)) {
      Actions.showToast('Access denied', 'error');
      return null;
    }
    var cert = {
      id: 'cert_' + Date.now(),
      studentId: studentId,
      courseId: courseId,
      studentName: student.name,
      nationalId: student.nationalId,
      studentCode: student.studentCode,
      grade: student.grade,
      major: student.major,
      school: student.school,
      courseHours: student.courseHours,
      scoreNumeric: score.finalScore || (score.supervisorScore.calculated + score.workshopScore.calculated),
      trackingCode: 'TRK' + Math.random().toString(36).substring(2, 10).toUpperCase(),
      issueDate: Utils.today(),
      stage1Approved: true,
      stage2Approved: false,
      approvalRequestId: null
    };
    var updated = [..._list('certificates'), cert];
    Store.update(function () { return { certificates: updated }; });
    Store.persist('certificates', 'update', updated);

    var regionExpert = _findRegionExpertByScope(users, student.province, student.region);
    var provinceExpert = _findProvinceExpertByScope(users, student.province);
    var hqExpert = _findHqExpert(users);
    var levels = [
      { role: 'region_expert', userId: regionExpert ? regionExpert.id : null, label: 'کارشناس منطقه' },
      { role: 'province_expert', userId: provinceExpert ? provinceExpert.id : null, label: 'کارشناس استان' },
      { role: 'hq', userId: hqExpert ? hqExpert.id : null, label: 'کارشناس ستاد' }
    ];
    var creatorManager = (requestActor && requestActor.role === ROLES.MANAGER ? requestActor : null) ||
      _findManagerByScope(users, student.school, student.province, student.region) ||
      _findManagerByScope(users, student.school);

    var ar = Actions.createApprovalRequest('certificate', cert.id, levels, creatorManager ? creatorManager.id : '');
    var certLinked = updated.map(function (c) {
      return c.id === cert.id ? Object.assign({}, c, { approvalRequestId: ar.id }) : c;
    });
    Store.update(function () { return { certificates: certLinked }; });
    Store.persist('certificates', 'update', certLinked);
    Actions.presentActionFeedback({
      mode: 'page',
      type: 'success',
      icon: 'workspace_premium',
      actionKindLabel: 'صدور گواهی',
      title: 'گواهی صادر و برای تایید ارسال شد',
      message: 'گواهی پایان دوره ایجاد شد و در صف تایید منطقه، استان و ستاد قرار گرفت.',
      meta: [
        { label: 'نام هنرجو', value: cert.studentName },
        { label: 'کد رهگیری', value: cert.trackingCode },
        { label: 'نمره نهایی', value: cert.scoreNumeric != null ? (Number(cert.scoreNumeric).toFixed(2) + ' / 20') : '-' }
      ],
      nextSteps: [
        'درخواست تایید از سطح منطقه شروع می‌شود.',
        'پس از تایید نهایی ستاد، گواهی قابل استفاده خواهد بود.'
      ],
      fromRoute: 'certificate-issue',
      backRoute: 'certificate-issue',
      nextRoute: 'certificate-issue',
      primaryLabel: 'مشاهده وضعیت گواهی‌ها',
      secondaryLabel: 'بازگشت'
    });
    return cert;
  },

  // ===================== LOCATION ENHANCEMENTS =====================

  assignLocationToStudent(studentId, locationData, assignedBy) {
    var writeDeny = _denyStaffWrite("location-review");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, assignedBy)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var student = _findStudentById(users, studentId);
    var actor = assignedBy ? _findUserById(users, assignedBy) : null;
    if (!student) {
      Actions.showToast('Student not found', 'error');
      return null;
    }
    if (!actor || actor.role !== ROLES.MANAGER || !_canActorAccessStudent(actor, student)) {
      Actions.showToast('Access denied', 'error');
      return null;
    }
    var loc = {
      id: 'loc_' + Date.now(),
      studentId: studentId,
      studentName: student ? student.name : '',
      orgType: locationData.orgType,
      orgName: locationData.orgName,
      orgAddress: locationData.orgAddress,
      orgPhone: locationData.orgPhone || '',
      province: locationData.province || student.province,
      region: locationData.region || student.region,
      activityField: locationData.activityField || '',
      orgIdentifier: locationData.orgIdentifier || '',
      mapLink: locationData.mapLink || '',
      supervisorFirstName: locationData.supervisorFirstName || '',
      supervisorLastName: locationData.supervisorLastName || '',
      supervisorPhone: locationData.supervisorPhone || '',
      supervisorRole: locationData.supervisorRole || '',
      guardianName: locationData.guardianName || '',
      guardianPhone: locationData.guardianPhone || '',
      consentLetterName: locationData.consentLetterName || '',
      consentFileSize: locationData.consentFileSize || '',
      consentFileData: locationData.consentFileData || '',
      consentFileMime: locationData.consentFileMime || '',
      assignedByManager: true,
      assignedBy: assignedBy,
      status: 'approved',
      verified: false,
      verifiedBy: null,
      verifiedAt: null,
      correctionNote: '',
      createdAt: Utils.today()
    };
    var updated = [..._list('locations'), loc];
    Store.update(function () { return { locations: updated }; });
    Store.persist('locations', 'update', updated);
    Actions._notify(studentId, 'location_assigned', 'محل کارآموزی توسط مدیر برای شما تعیین شد', loc.id);
    Actions.showToast('محل کارآموزی به هنرجو تخصیص یافت');
    return loc;
  },

  // ===================== INTERNSHIP PLACE BANK =====================

  createInternshipPlace(payload, actorId) {
    var writeDeny = _denyStaffWrite("internship-places");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, actorId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var actor = _findUserById(users, actorId);
    if (!_canManageInternshipPlace(actor)) {
      _denyAccess('شما مجاز به ثبت مکان جدید نیستید');
      return null;
    }
    var name = String((payload && payload.name) || '').trim();
    var province = String((payload && payload.province) || actor.province || '').trim();
    var region = String((payload && payload.region) || actor.region || '').trim();
    var capacityTotal = Number((payload && payload.capacity_total) || 0);
    if (!name || !province || !region || !Number.isFinite(capacityTotal) || capacityTotal <= 0) {
      Actions.showToast('نام مکان، استان، منطقه و ظرفیت الزامی است.', 'warning');
      return null;
    }
    var scopeType = _normalizeScopeTypeByRole(actor.role, payload && payload.visibility_scope_type);
    if (!scopeType) {
      Actions.showToast('نوع دامنه مشاهده برای نقش شما معتبر نیست.', 'error');
      return null;
    }
    var scopeIdsRaw = _cleanStringList(payload && payload.visibility_scope_ids);
    var scopeIds = [];
    if (actor.role === ROLES.MANAGER) {
      scopeIds = [String(actor.school || '').trim()];
    } else if (scopeType === 'region_all') {
      scopeIds = [String(actor.province || '').trim() + '::' + String(actor.region || '').trim()];
    } else if (scopeType === 'province_all') {
      scopeIds = [String(actor.province || '').trim()];
    } else {
      scopeIds = scopeIdsRaw;
    }
    if (!scopeIds.length) {
      Actions.showToast('برای دامنه انتخابی، حداقل یک مورد باید مشخص شود.', 'warning');
      return null;
    }
    var now = DateUtils.nowTimestamp();
    var place = {
      id: 'plc_' + now,
      name: name,
      placeType: String((payload && payload.placeType) || 'center').trim(),
      province: province,
      region: region,
      address: String((payload && payload.address) || '').trim(),
      phone: String((payload && payload.phone) || '').trim(),
      supervisorName: String((payload && payload.supervisorName) || '').trim(),
      supervisorContact: String((payload && payload.supervisorContact) || '').trim(),
      capacity_total: Math.trunc(capacityTotal),
      capacity_remaining: Math.trunc(capacityTotal),
      majors: _cleanStringList(payload && payload.majors),
      description: String((payload && payload.description) || '').trim(),
      status: 'active',
      visibility_scope_type: scopeType,
      visibility_scope_ids: scopeIds,
      createdBy: actorId,
      createdByRole: actor.role,
      createdAt: now,
      updatedAt: now
    };
    var updated = _list('internshipPlaces').concat([place]);
    Store.update(function () { return { internshipPlaces: updated }; });
    Store.persist('internshipPlaces', 'update', updated);
    Actions.showToast('مکان کارآموزی با موفقیت ثبت شد.', 'success');
    return place;
  },

  updateInternshipPlace(placeId, payload, actorId) {
    var writeDeny = _denyStaffWrite("internship-places");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, actorId)) return false;
    var actor = _findUserById(users, actorId);
    if (!_canManageInternshipPlace(actor)) return false;
    var places = _list('internshipPlaces');
    var target = places.find(function (p) { return String(p.id) === String(placeId); });
    if (!target) return false;
    var allowedScopeType = _normalizeScopeTypeByRole(actor.role, payload && payload.visibility_scope_type || target.visibility_scope_type);
    var nextScopeIds = _cleanStringList(payload && payload.visibility_scope_ids);
    if (allowedScopeType === 'school_only') nextScopeIds = [String(actor.school || '').trim()];
    if (allowedScopeType === 'region_all') nextScopeIds = [String(actor.province || '').trim() + '::' + String(actor.region || '').trim()];
    if (allowedScopeType === 'province_all') nextScopeIds = [String(actor.province || '').trim()];
    var updated = places.map(function (p) {
      if (String(p.id) !== String(placeId)) return p;
      var total = Number(payload && payload.capacity_total != null ? payload.capacity_total : p.capacity_total);
      var used = Math.max(0, Number(p.capacity_total || 0) - Number(p.capacity_remaining || 0));
      if (!Number.isFinite(total) || total < used) total = Number(p.capacity_total || 0);
      var remaining = Math.max(0, Math.trunc(total) - used);
      var status = String((payload && payload.status) || p.status || 'active');
      if (remaining <= 0) status = 'full_capacity';
      return Object.assign({}, p, {
        name: String((payload && payload.name) || p.name || '').trim(),
        placeType: String((payload && payload.placeType) || p.placeType || '').trim(),
        province: String((payload && payload.province) || p.province || '').trim(),
        region: String((payload && payload.region) || p.region || '').trim(),
        address: String((payload && payload.address) || p.address || '').trim(),
        phone: String((payload && payload.phone) || p.phone || '').trim(),
        supervisorName: String((payload && payload.supervisorName) || p.supervisorName || '').trim(),
        supervisorContact: String((payload && payload.supervisorContact) || p.supervisorContact || '').trim(),
        majors: _cleanStringList(payload && payload.majors || p.majors),
        description: String((payload && payload.description) || p.description || '').trim(),
        capacity_total: Math.trunc(total),
        capacity_remaining: Math.trunc(remaining),
        status: status,
        visibility_scope_type: allowedScopeType || p.visibility_scope_type,
        visibility_scope_ids: nextScopeIds.length ? nextScopeIds : p.visibility_scope_ids,
        updatedAt: DateUtils.nowTimestamp()
      });
    });
    Store.update(function () { return { internshipPlaces: updated }; });
    Store.persist('internshipPlaces', 'update', updated);
    Actions.showToast('اطلاعات مکان به‌روزرسانی شد.', 'success');
    return true;
  },

  setInternshipPlaceStatus(placeId, status, actorId) {
    return Actions.updateInternshipPlace(placeId, { status: status }, actorId);
  },

  listVisibleInternshipPlacesForStudent(studentId) {
    var users = Store.get().users || SEED_USERS;
    var student = _findStudentById(users, studentId);
    if (!student) return [];
    return _list('internshipPlaces').filter(function (place) {
      var placeStatus = String(place.status || 'inactive');
      if (placeStatus !== 'active') return false;
      if (Number(place.capacity_remaining || 0) <= 0) return false;
      return _isStudentInPlaceScope(student, place);
    });
  },

  submitInternshipPlaceRequest(data, actorId) {
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, actorId)) return null;
    var actor = _findUserById(users, actorId);
    if (!actor || actor.role !== ROLES.STUDENT || String(actor.id) !== String(data && data.studentId || '')) {
      _denyAccess('فقط هنرجو می‌تواند درخواست انتخاب مکان ثبت کند');
      return null;
    }
    var requests = _list('internshipPlaceRequests');
    var hasOpen = requests.some(function (r) {
      return String(r.studentId) === String(actor.id) &&
        ['submitted', 'pending_workshop_supervisor_approval', 'approved_by_workshop_supervisor', 'finalized'].includes(String(r.status || ''));
    });
    if (hasOpen) {
      Actions.showToast('برای این دوره، یک درخواست فعال دارید.', 'warning');
      return null;
    }
    var placeId = data && data.placeId ? String(data.placeId) : '';
    var manualPlaceDraft = data && data.manualPlaceDraft ? Object.assign({}, data.manualPlaceDraft) : null;
    if (!placeId && !manualPlaceDraft) {
      Actions.showToast('انتخاب مکان یا ثبت دستی الزامی است.', 'warning');
      return null;
    }
    if (placeId) {
      var visible = Actions.listVisibleInternshipPlacesForStudent(actor.id);
      var found = visible.find(function (p) { return String(p.id) === placeId; });
      if (!found) {
        Actions.showToast('این مکان برای شما قابل انتخاب نیست.', 'error');
        return null;
      }
    }
    var now = DateUtils.nowTimestamp();
    var req = {
      id: 'ipr_' + now,
      studentId: actor.id,
      placeId: placeId || null,
      manualPlaceDraft: manualPlaceDraft,
      status: 'pending_workshop_supervisor_approval',
      supervisorId: null,
      decisionNote: '',
      createdAt: now,
      updatedAt: now
    };
    var nextRequests = requests.concat([req]);
    Store.update(function () { return { internshipPlaceRequests: nextRequests }; });
    Store.persist('internshipPlaceRequests', 'update', nextRequests);
    Actions.showToast('درخواست انتخاب محل برای بررسی سرپرست ارسال شد.', 'success');
    return req;
  },

  reviewInternshipPlaceRequest(requestId, decision, supervisorId, note) {
    var writeDeny = _denyStaffWrite("internship-places");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, supervisorId)) return false;
    var supervisor = _findUserById(users, supervisorId);
    if (!supervisor || supervisor.role !== ROLES.SUPERVISOR) {
      _denyAccess('فقط سرپرست کارگاه می‌تواند این درخواست را بررسی کند');
      return false;
    }
    var requests = _list('internshipPlaceRequests');
    var target = requests.find(function (r) { return String(r.id) === String(requestId); });
    if (!target || String(target.status) !== 'pending_workshop_supervisor_approval') return false;
    if (String(decision) === 'reject') {
      var rejected = requests.map(function (r) {
        if (String(r.id) !== String(requestId)) return r;
        return Object.assign({}, r, {
          status: 'rejected_by_workshop_supervisor',
          supervisorId: supervisorId,
          decisionNote: String(note || '').trim(),
          updatedAt: DateUtils.nowTimestamp()
        });
      });
      Store.update(function () { return { internshipPlaceRequests: rejected }; });
      Store.persist('internshipPlaceRequests', 'update', rejected);
      Actions.showToast('درخواست رد شد و هنرجو می‌تواند مکان جدید انتخاب کند.', 'warning');
      return true;
    }
    var place = target.placeId ? _list('internshipPlaces').find(function (p) { return String(p.id) === String(target.placeId); }) : null;
    if (place) {
      var remaining = Number(place.capacity_remaining || 0);
      if (remaining <= 0) {
        Actions.showToast('ظرفیت این مکان تکمیل شده است.', 'error');
        return false;
      }
      var nextPlaces = _list('internshipPlaces').map(function (p) {
        if (String(p.id) !== String(place.id)) return p;
        var nextRemaining = Math.max(0, Number(p.capacity_remaining || 0) - 1);
        return Object.assign({}, p, {
          capacity_remaining: nextRemaining,
          status: nextRemaining <= 0 ? 'full_capacity' : p.status,
          updatedAt: DateUtils.nowTimestamp()
        });
      });
      Store.update(function () { return { internshipPlaces: nextPlaces }; });
      Store.persist('internshipPlaces', 'update', nextPlaces);
    }
    var approved = requests.map(function (r) {
      if (String(r.id) !== String(requestId)) return r;
      return Object.assign({}, r, {
        status: 'finalized',
        supervisorId: supervisorId,
        decisionNote: String(note || '').trim(),
        updatedAt: DateUtils.nowTimestamp()
      });
    });
    Store.update(function () { return { internshipPlaceRequests: approved }; });
    Store.persist('internshipPlaceRequests', 'update', approved);

    var student = _findStudentById(users, target.studentId);
    if (student) {
      var resolvedPlace = place || (target.manualPlaceDraft || {});
      Actions.addLocation({
        studentId: student.id,
        studentName: student.name,
        orgType: resolvedPlace.placeType || 'private',
        orgName: resolvedPlace.name || resolvedPlace.orgName || 'محل دستی',
        orgAddress: resolvedPlace.address || resolvedPlace.orgAddress || '-',
        orgPhone: resolvedPlace.phone || resolvedPlace.orgPhone || '',
        province: resolvedPlace.province || student.province,
        region: resolvedPlace.region || student.region,
        guardianName: resolvedPlace.supervisorName || resolvedPlace.guardianName || '',
        guardianPhone: resolvedPlace.supervisorContact || resolvedPlace.guardianPhone || '',
        assignedByManager: false
      }, { actorId: student.id, status: 'submitted' });
    }
    Actions.showToast('درخواست تایید شد و ظرفیت به‌روزرسانی گردید.', 'success');
    return true;
  },

  promoteManualPlaceToBank(requestId, managerId, placePayload) {
    var writeDeny = _denyStaffWrite("internship-places");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, managerId)) return null;
    var manager = _findUserById(users, managerId);
    if (!manager || manager.role !== ROLES.MANAGER) return null;
    var req = _list('internshipPlaceRequests').find(function (r) { return String(r.id) === String(requestId); });
    if (!req || !req.manualPlaceDraft) return null;
    var merged = Object.assign({}, req.manualPlaceDraft, placePayload || {});
    if (!merged.visibility_scope_type) merged.visibility_scope_type = 'school_only';
    if (!Array.isArray(merged.visibility_scope_ids) || !merged.visibility_scope_ids.length) {
      merged.visibility_scope_ids = [String(manager.school || '').trim()];
    }
    if (!merged.capacity_total) merged.capacity_total = 1;
    var created = Actions.createInternshipPlace(merged, managerId);
    if (!created) return null;
    var updated = _list('internshipPlaceRequests').map(function (r) {
      if (String(r.id) !== String(requestId)) return r;
      return Object.assign({}, r, { promotedPlaceId: created.id, updatedAt: DateUtils.nowTimestamp() });
    });
    Store.update(function () { return { internshipPlaceRequests: updated }; });
    Store.persist('internshipPlaceRequests', 'update', updated);
    Actions.showToast('درخواست دستی با موفقیت به بانک مکان افزوده شد.', 'success');
    return created;
  },

  assignGuestStudentToSchool(studentId, managerId, options) {
    var writeDeny = _denyStaffWrite("students-directory");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, managerId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return false;
    }
    var manager = _findUserById(users, managerId);
    var student = _findStudentById(users, studentId);
    var currentActor = _getCurrentActor(users);

    if (!manager || manager.role !== ROLES.MANAGER || !currentActor || String(currentActor.id) !== String(manager.id)) {
      Actions.showToast('مدیر معتبر برای ثبت هنرجوی مهمان پیدا نشد.', 'error');
      return false;
    }
    if (!student) {
      Actions.showToast('هنرجوی انتخاب‌شده یافت نشد.', 'error');
      return false;
    }

    var hostSchool = String((options && options.hostSchool) || manager.school || '').trim();
    var hostProvince = String((options && options.hostProvince) || manager.province || '').trim();
    var hostRegion = String((options && options.hostRegion) || manager.region || '').trim();
    if (!hostSchool) {
      Actions.showToast('مدرسه مقصد برای هنرجوی مهمان مشخص نیست.', 'error');
      return false;
    }
    if (!_eq(manager.school, hostSchool) || !_eq(manager.province, hostProvince) || (hostRegion && !_eq(manager.region, hostRegion))) {
      _denyAccess('امکان ثبت هنرجوی مهمان فقط برای مدرسه و محدوده خود مدیر وجود دارد');
      return false;
    }
    if (String(student.school || '').trim() === hostSchool) {
      Actions.showToast('این هنرجو در همین مدرسه تحصیل می‌کند و نیاز به انتقال مهمان ندارد.', 'warning');
      return false;
    }

    var now = DateUtils.nowTimestamp();
    var nextUsers = users.map(function (u) {
      if (String(u.id) !== String(studentId)) return u;
      return Object.assign({}, u, {
        internshipGuestActive: true,
        internshipHostSchool: hostSchool,
        internshipHostProvince: hostProvince,
        internshipHostRegion: hostRegion,
        internshipGuestAssignedBy: managerId,
        internshipGuestAssignedAt: now,
        internshipGuestOriginSchool: String(u.school || '').trim(),
        internshipGuestOriginProvince: String(u.province || '').trim(),
        internshipGuestOriginRegion: String(u.region || '').trim()
      });
    });
    Store.update(function () { return { users: nextUsers }; });
    Store.persist('users', 'update', nextUsers);

    var stateAfter = Store.get() || {};
    var currentUser = stateAfter.currentUser;
    if (currentUser && String(currentUser.id) === String(studentId)) {
      var patchedCurrent = nextUsers.find(function (u) { return String(u.id) === String(studentId); }) || currentUser;
      Store.update(function () { return { currentUser: patchedCurrent }; });
      Store.persist('currentUser', 'update', patchedCurrent);
    }

    Actions._notify(studentId, 'guest_assigned', 'شما برای دوره کارورزی به مدرسه «' + hostSchool + '» منتقل شدید.', studentId);
    Actions.showToast('هنرجوی مهمان با موفقیت به مدرسه شما اضافه شد.', 'success');
    return true;
  },

  findGuestStudentByNationalId(managerId, nationalIdInput) {
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, managerId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var manager = _findUserById(users, managerId);
    if (!manager || manager.role !== ROLES.MANAGER) {
      Actions.showToast('مدیر معتبر برای استعلام هنرجوی مهمان پیدا نشد.', 'error');
      return null;
    }

    function _toEnDigits(value) {
      return String(value || '')
        .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
        .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    }

    var nationalId = _toEnDigits(nationalIdInput).trim();
    if (!/^\d{10}$/.test(nationalId)) {
      Actions.showToast('کد ملی باید ۱۰ رقم باشد.', 'warning');
      return null;
    }

    var student = (users || []).find(function (u) {
      return u &&
        u.role === ROLES.STUDENT &&
        String(u.nationalId || '').trim() === nationalId;
    }) || null;

    if (!student) {
      Actions.showToast('هنرجویی با این کد ملی یافت نشد.', 'error');
      return null;
    }

    var hostSchool = String(manager.school || '').trim();
    if (!hostSchool) {
      Actions.showToast('مدرسه مقصد مدیر مشخص نیست.', 'error');
      return null;
    }
    if (String(student.school || '').trim() === hostSchool) {
      Actions.showToast('این هنرجو در همین مدرسه تحصیل می‌کند و مهمان محسوب نمی‌شود.', 'warning');
      return null;
    }

    return {
      id: student.id,
      name: student.name || '',
      nationalId: String(student.nationalId || '').trim(),
      studentCode: student.studentCode || '-',
      grade: student.grade || '-',
      major: student.major || '-',
      school: student.school || '-',
      province: student.province || '-',
      region: student.region || '-'
    };
  },

  registerGuestStudentToSchool(managerId, guestData) {
    var writeDeny = _denyStaffWrite("students-directory");
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return null; }
    var users = Store.get().users || SEED_USERS;
    if (!_actorMatchesUserId(users, managerId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return null;
    }
    var manager = _findUserById(users, managerId);
    if (!manager || manager.role !== ROLES.MANAGER) {
      Actions.showToast('مدیر معتبر برای ثبت هنرجوی مهمان پیدا نشد.', 'error');
      return null;
    }

    function _toEnDigits(value) {
      return String(value || '').replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
        .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    }

    var firstName = String((guestData && guestData.firstName) || '').trim();
    var lastName = String((guestData && guestData.lastName) || '').trim();
    var nationalId = _toEnDigits((guestData && guestData.nationalId) || '').trim();
    var originSchool = String((guestData && guestData.originSchool) || '').trim();
    var originProvince = String((guestData && guestData.originProvince) || '').trim();
    var originRegion = String((guestData && guestData.originRegion) || '').trim();
    var grade = Number((guestData && guestData.grade) || 11);
    var major = String((guestData && guestData.major) || '').trim();

    if (!firstName || !lastName || !nationalId || !originSchool || !originProvince || !originRegion || !major) {
      Actions.showToast('لطفا اطلاعات اصلی هنرجوی مهمان را کامل کنید.', 'warning');
      return null;
    }
    if (!/^\d{10}$/.test(nationalId)) {
      Actions.showToast('کد ملی باید ۱۰ رقم باشد.', 'warning');
      return null;
    }
    if (users.some(function (u) { return String(u.nationalId || '').trim() === nationalId; })) {
      Actions.showToast('با این کد ملی قبلا کاربر ثبت شده است.', 'error');
      return null;
    }

    var nextId = 'u_guest_' + Date.now();
    var nextStudentCode = 'G' + String(Date.now()).slice(-6);
    var fullName = (firstName + ' ' + lastName).trim();
    var courseHours = grade === 12 ? 160 : 120;
    var now = DateUtils.nowTimestamp();

    var student = {
      id: nextId,
      role: ROLES.STUDENT,
      name: fullName,
      nationalId: nationalId,
      studentCode: nextStudentCode,
      school: originSchool,
      province: originProvince,
      region: originRegion,
      grade: grade,
      major: major,
      course: 'کارورزی',
      courseHours: courseHours,
      password: String((guestData && guestData.password) || '').trim(),
      guardianName: String((guestData && guestData.guardianName) || '').trim(),
      guardianPhone: String((guestData && guestData.guardianPhone) || '').trim(),
      residenceAddress: String((guestData && guestData.residenceAddress) || '').trim(),
      phone: String((guestData && guestData.phone) || '').trim(),
      landline: String((guestData && guestData.landline) || '').trim(),
      internshipGuestActive: true,
      internshipHostSchool: String(manager.school || '').trim(),
      internshipHostProvince: String(manager.province || '').trim(),
      internshipHostRegion: String(manager.region || '').trim(),
      internshipGuestAssignedBy: managerId,
      internshipGuestAssignedAt: now,
      internshipGuestOriginSchool: originSchool,
      internshipGuestOriginProvince: originProvince,
      internshipGuestOriginRegion: originRegion
    };

    var nextUsers = users.concat([student]);
    Store.update(function () { return { users: nextUsers }; });
    Store.persist('users', 'update', nextUsers);

    Actions.showToast('هنرجوی مهمان با موفقیت ثبت و به مدرسه اضافه شد.', 'success');
    return student;
  },

  verifyLocation(locationId, supervisorId, verified, correctionNote) {
    var users = Store.get().users || SEED_USERS;
    var actor = _resolveActor(users, supervisorId);
    var writeDeny = _denyStaffWrite("location-verify", actor);
    if (writeDeny) { Actions.showToast(writeDeny, "warning"); return false; }
    if (!_actorMatchesUserId(users, supervisorId)) {
      _denyAccess('شناسه کاربر با نشست فعلی مطابقت ندارد');
      return false;
    }
    var classes = _list('classes');
    var location = _list('locations').find(function (item) { return item.id === locationId; });
    if (!location) {
      Actions.showToast('محل کارآموزی یافت نشد', 'error');
      return false;
    }
    if (!actor || ![ROLES.SUPERVISOR, ROLES.WORKSHOP_EXPERT].includes(actor.role) || !_studentBelongsToActorClass(actor, location.studentId, classes)) {
      _denyAccess('شما مجاز به ثبت نتیجه بازدید این محل نیستید');
      return false;
    }
    const updated = _list('locations').map(function (l) {
      if (l.id !== locationId) return l;
      return Object.assign({}, l, {
        verified: verified,
        verifiedBy: supervisorId,
        verifiedAt: Utils.today(),
        correctionNote: verified ? '' : (correctionNote || '')
      });
    });
    Store.update(function () { return { locations: updated }; });
    Store.persist('locations', 'update', updated);
    if (!verified) {
      var loc = updated.find(function (l) { return l.id === locationId; });
      if (loc) {
        Actions._notify(loc.studentId, 'location_correction', 'مربی ناظر اصلاحاتی برای محل کارآموزی درخواست کرده: ' + (correctionNote || ''), locationId);
      }
    }
    Actions.showToast(verified ? 'محل کارآموزی تایید شد' : 'درخواست اصلاح ارسال شد', verified ? 'success' : 'warning');
  },

  correctLocation(locationId, corrections) {
    var users = Store.get().users || SEED_USERS;
    var actor = _getCurrentActor(users);
    var location = _list('locations').find(function (l) { return l.id === locationId; });
    if (!location) {
      Actions.showToast('محل کارآموزی یافت نشد', 'error');
      return false;
    }
    if (!actor || actor.role !== ROLES.STUDENT || String(location.studentId) !== String(actor.id)) {
      _denyAccess('فقط هنرجو می‌تواند محل کارآموزی خودش را اصلاح کند');
      return false;
    }
    const updated = _list('locations').map(function (l) {
      if (l.id !== locationId) return l;
      return Object.assign({}, l, corrections, { verified: false, verifiedBy: null, verifiedAt: null, correctionNote: '' });
    });
    Store.update(function () { return { locations: updated }; });
    Store.persist('locations', 'update', updated);
    Actions.showToast('اطلاعات محل کارآموزی اصلاح شد');
    return true;
  }
};


