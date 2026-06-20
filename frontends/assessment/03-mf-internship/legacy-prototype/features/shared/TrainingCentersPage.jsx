// ===================== TRAINING CENTERS PAGE =====================

function TrainingCentersPage({ user }) {
  const centers = useStore((s) => s.centers || []);
  const [search, setSearch] = React.useState("");
  const [filterField, setFilterField] = React.useState("");
  const [filterProvince, setFilterProvince] = React.useState("");
  const [showForm, setShowForm] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    activityField: "",
    orgType: "private",
    province: "",
    region: "",
    address: "",
    phone: "",
  });

  const filtered = centers.filter((c) => {
    const matchSearch =
      !search || c.name.includes(search) || c.activityField.includes(search);
    const matchField = !filterField || c.activityField === filterField;
    const matchProv = !filterProvince || c.province === filterProvince;
    return matchSearch && matchField && matchProv;
  });

  const canManage = [ROLES.MANAGER, ROLES.REGION_EXPERT].includes(user.role) && legacyCanRenderWriteActions("centers", user);

  const handleSubmit = () => {
    if (!form.name || !form.activityField || !form.province) {
      Actions.showToast("لطفاً فیلدهای الزامی را پر کنید", "warning");
      return;
    }
    Actions.addCenter({ ...form, majors: [form.activityField] });
    setForm({
      name: "",
      activityField: "",
      orgType: "private",
      province: "",
      region: "",
      address: "",
      phone: "",
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-6 fade-in">
      <LegacyModuleReadOnlyBanner route="centers" user={user} />
      <div className="page-header">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            بانک مراکز کارآموزی
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {`${centers.length} مرکز ثبت شده`}
          </p>
        </div>
        <div className="page-header-actions">
          {canManage && (
            <Btn icon="add" onClick={() => setShowForm(true)}>
              افزودن مرکز
            </Btn>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input
          name="search"
          value={search}
          onChange={setSearch}
          placeholder="جستجو در نام یا حوزه فعالیت..."
        />
        <Select
          name="field"
          value={filterField}
          onChange={setFilterField}
          options={ACTIVITY_FIELDS}
          placeholder="همه حوزه‌ها"
        />
        <Select
          name="province"
          value={filterProvince}
          onChange={setFilterProvince}
          options={PROVINCES}
          placeholder="همه استان‌ها"
        />
      </div>
      {showForm && (
        <Card title="افزودن مرکز جدید">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="نام مرکز"
              name="name"
              value={form.name}
              onChange={(v) => setForm((f) => ({ ...f, name: v }))}
              required
            />
            <Select
              label="حوزه فعالیت"
              name="field"
              value={form.activityField}
              onChange={(v) => setForm((f) => ({ ...f, activityField: v }))}
              options={ACTIVITY_FIELDS}
              required
            />
            <Select
              label="نوع"
              name="type"
              value={form.orgType}
              onChange={(v) => setForm((f) => ({ ...f, orgType: v }))}
              options={ORG_TYPES}
            />
            <Select
              label="استان"
              name="province"
              value={form.province}
              onChange={(v) => setForm((f) => ({ ...f, province: v }))}
              options={PROVINCES}
              required
            />
            <Input
              label="منطقه"
              name="region"
              value={form.region}
              onChange={(v) => setForm((f) => ({ ...f, region: v }))}
            />
            <Input
              label="شماره تماس"
              name="phone"
              value={form.phone}
              onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
            />
          </div>
          <Textarea
            label="آدرس"
            name="address"
            value={form.address}
            onChange={(v) => setForm((f) => ({ ...f, address: v }))}
            rows={2}
            className="mt-4"
          />
          <div className="flex justify-end gap-3 mt-4">
            <Btn variant="secondary" onClick={() => setShowForm(false)}>
              انصراف
            </Btn>
            <Btn onClick={handleSubmit} icon="add">
              افزودن
            </Btn>
          </div>
        </Card>
      )}
      {filtered.length === 0 ? (
        <EmptyState
          icon="business"
          title="مرکزی یافت نشد"
          description="فیلترها را تغییر دهید"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <div key={c.id} className="card card-hover p-5 flex flex-col">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-900 truncate">{c.name}</h3>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {c.activityField}
                  </p>
                </div>
                <Badge
                  variant={c.orgType === "private" ? "primary" : "default"}
                >
                  {c.orgType === "private" ? "خصوصی" : "دولتی"}
                </Badge>
              </div>
              <div className="flex items-center gap-1 mb-3">
                <Stars rating={c.averageRating} total={c.totalRatings} />
              </div>
              <div className="text-xs text-gray-500 space-y-1 flex-1">
                <div className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">
                    location_on
                  </span>
                  {`${c.province}${c.region ? " — " + c.region : ""}`}
                </div>
                {c.phone && (
                  <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm">
                      phone
                    </span>
                    {c.phone}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1">
                  <Badge variant={c.isApproved ? "success" : "warning"}>
                    {c.isApproved ? "تأیید شده" : "در انتظار تأیید"}
                  </Badge>
                </div>
                {user.role === ROLES.STUDENT && (
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((r) => (
                      <button
                        key={r}
                        onClick={() => Actions.rateCenter(c.id, r)}
                        className="text-sm text-gray-300 hover:text-amber-400 transition-colors"
                      >
                        ★
                      </button>
                    ))}
                  </div>
                )}
                {canManage && !c.isApproved && (
                  <Btn
                    size="sm"
                    variant="success"
                    onClick={() => Actions.updateCenterApproval(c.id, true)}
                  >
                    تأیید
                  </Btn>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
