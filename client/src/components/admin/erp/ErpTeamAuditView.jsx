import React, { useMemo, useState } from 'react';
import { formatIST } from '../../../utils/erpHelpers';

function getRoleBadge(role) {
  switch (String(role || '').toLowerCase()) {
    case 'owner':
      return 'erp-badge erp-badge-danger';
    case 'manager':
      return 'erp-badge erp-badge-accent';
    default:
      return 'erp-badge erp-badge-success';
  }
}

export function ErpTeamAuditView({
  adminUsers = [],
  auditLogs = [],
  currentAdmin = { adminCode: 'OWNER', adminName: 'Store Owner', adminRole: 'owner' },
  token,
  onRefresh,
  showToast
}) {
  const isOwner = String(currentAdmin?.adminRole || '').toLowerCase() === 'owner';

  const [form, setForm] = useState({
    adminCode: '',
    displayName: '',
    role: 'staff',
    pin: ''
  });
  const [creating, setCreating] = useState(false);
  const [filterAdmin, setFilterAdmin] = useState('all');
  const [filterAction, setFilterAction] = useState('all');

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPin, setResetPin] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const uniqueAdmins = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.admin_code).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [auditLogs]);

  const uniqueActions = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.action).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [auditLogs]);

  const filteredLogs = useMemo(
    () =>
      auditLogs.filter((l) => {
        if (filterAdmin !== 'all' && l.admin_code !== filterAdmin) return false;
        if (filterAction !== 'all' && l.action !== filterAction) return false;
        return true;
      }),
    [auditLogs, filterAdmin, filterAction]
  );

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (!form.adminCode.trim() || !form.displayName.trim() || form.pin.trim().length < 4) {
      showToast('Enter Admin ID (2+ chars), Name, and PIN (4+ chars).');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create Admin ID');
      showToast(`Created Admin ID ${data.user.admin_code} (${data.user.display_name})`);
      setForm({ adminCode: '', displayName: '', role: 'staff', pin: '' });
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (u) => {
    setUpdatingId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ isActive: !u.is_active })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');
      showToast(`${u.admin_code} ${data.user.is_active ? 'activated' : 'paused'}`);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetPinSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget || resetPin.trim().length < 4) {
      showToast('PIN must be at least 4 characters.');
      return;
    }
    setUpdatingId(resetTarget.id);
    try {
      const res = await fetch(`/api/admin/users/${resetTarget.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ pin: resetPin.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update PIN');
      showToast(`PIN updated for ${resetTarget.admin_code}`);
      setResetTarget(null);
      setResetPin('');
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteAdmin = async (u) => {
    if (!window.confirm(`Delete Admin ID "${u.admin_code}" (${u.display_name})? Audit logs will remain intact.`)) {
      return;
    }
    setUpdatingId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete Admin ID');
      showToast(`Removed Admin ID ${u.admin_code}`);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="erp-view" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Current Signed-In Admin Banner */}
      <div className="erp-card">
        <div className="erp-sales-filter-bar">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>Active Admin Session:</strong>
              <span className="erp-mono" style={{ fontWeight: 700, fontSize: 13 }}>
                {currentAdmin.adminCode}
              </span>
              <span>— {currentAdmin.adminName}</span>
              <span className={getRoleBadge(currentAdmin.adminRole)}>
                {String(currentAdmin.adminRole || 'staff').toUpperCase()}
              </span>
            </div>
            <p className="erp-hint" style={{ marginTop: 4 }}>
              Every stock update, Pack &amp; Scan, website order update, aur invoice generation automatic is Admin ID ke naam se Supabase backend audit log mein save hota hai.
            </p>
          </div>
          <span className="erp-badge erp-badge-success">{adminUsers.length} Team IDs</span>
        </div>
      </div>

      {/* Team Directory + Create Form */}
      <div className="erp-settings-grid">
        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Admin &amp; Staff IDs</h3>
            <span className="erp-badge erp-badge-accent">Owner Controlled</span>
          </div>

          <div className="erp-table-responsive">
            <table className="erp-data-table">
              <thead>
                <tr>
                  <th>Admin ID</th>
                  <th>Name &amp; Role</th>
                  <th>Status</th>
                  <th>Last Login (IST)</th>
                  {isOwner && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong className="erp-mono">{u.admin_code}</strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{u.display_name}</div>
                      <span className={getRoleBadge(u.role)} style={{ marginTop: 3 }}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <span className={`erp-badge ${u.is_active ? 'erp-badge-success' : 'erp-badge-warning'}`}>
                        {u.is_active ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="erp-hint">
                      {u.last_login_at ? formatIST(u.last_login_at) : 'Never'}
                    </td>
                    {isOwner && (
                      <td>
                        <div className="erp-btn-group">
                          <button
                            type="button"
                            disabled={updatingId === u.id}
                            className="erp-btn erp-btn-secondary erp-btn-sm"
                            onClick={() => {
                              setResetTarget(u);
                              setResetPin('');
                            }}
                          >
                            Reset PIN
                          </button>
                          {u.admin_code !== 'OWNER' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === u.id}
                                className="erp-btn erp-btn-ghost erp-btn-sm"
                                onClick={() => handleToggleActive(u)}
                              >
                                {u.is_active ? 'Pause' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === u.id}
                                className="erp-btn erp-btn-danger erp-btn-sm"
                                onClick={() => handleDeleteAdmin(u)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <form className="erp-card" onSubmit={handleCreateAdmin}>
          <div className="erp-card-header">
            <h3>Create New Staff / Partner Admin ID</h3>
            {!isOwner && <span className="erp-badge erp-badge-warning">Owner Only</span>}
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>Admin ID (Login Username) *</label>
              <input
                type="text"
                required
                disabled={!isOwner}
                value={form.adminCode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    adminCode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                  }))
                }
                placeholder="e.g. RAVI, STAFF01, PACK02"
              />
            </div>

            <div className="erp-form-group">
              <label>Full Name *</label>
              <input
                type="text"
                required
                disabled={!isOwner}
                value={form.displayName}
                onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                placeholder="e.g. Ravi Patel"
              />
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>Role</label>
              <select
                disabled={!isOwner}
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
              >
                <option value="staff">Staff (Pack, Invoices &amp; Orders)</option>
                <option value="manager">Manager (Full Ops)</option>
                <option value="owner">Co-Owner (Can Manage IDs)</option>
              </select>
            </div>

            <div className="erp-form-group">
              <label>Login PIN / Password (4+ chars) *</label>
              <input
                type="password"
                required
                disabled={!isOwner}
                value={form.pin}
                onChange={(e) => setForm((p) => ({ ...p, pin: e.target.value }))}
                placeholder="Create staff PIN"
              />
            </div>
          </div>

          {resetTarget && (
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--accent)',
                marginBottom: 12
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                Reset PIN for {resetTarget.admin_code} ({resetTarget.display_name})
              </div>
              <div className="erp-form-row" style={{ alignItems: 'center' }}>
                <input
                  type="password"
                  value={resetPin}
                  onChange={(e) => setResetPin(e.target.value)}
                  placeholder="New PIN (4+ chars)"
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="erp-btn erp-btn-primary erp-btn-sm"
                  onClick={handleResetPinSubmit}
                >
                  Save PIN
                </button>
                <button
                  type="button"
                  className="erp-btn erp-btn-ghost erp-btn-sm"
                  onClick={() => setResetTarget(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <button type="submit" disabled={!isOwner || creating} className="erp-btn erp-btn-primary">
            {creating ? 'Creating...' : '+ Create Admin ID'}
          </button>
        </form>
      </div>

      {/* Full Admin Audit Log */}
      <div className="erp-card">
        <div className="erp-card-header">
          <div>
            <h3>Backend Activity Audit Trail ({filteredLogs.length})</h3>
            <p className="erp-hint">
              Customer invoices par kuch print nahi hoga — sirf yahan backend mein dikhega ki kis Admin ID ne kaunsa stock, invoice ya order update kiya.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={filterAdmin}
              onChange={(e) => setFilterAdmin(e.target.value)}
              style={{ width: 'auto', minWidth: 140 }}
            >
              {uniqueAdmins.map((id) => (
                <option key={id} value={id}>
                  {id === 'all' ? 'All Admin IDs' : `By ${id}`}
                </option>
              ))}
            </select>
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              style={{ width: 'auto', minWidth: 155 }}
            >
              {uniqueActions.map((act) => (
                <option key={act} value={act}>
                  {act === 'all' ? 'All Actions' : act}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="erp-table-responsive">
          <table className="erp-data-table">
            <thead>
              <tr>
                <th>Time (IST)</th>
                <th>Updated By</th>
                <th>Action</th>
                <th>Reference</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length ? (
                filteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="erp-hint" style={{ whiteSpace: 'nowrap' }}>
                      {formatIST(log.created_at)}
                    </td>
                    <td>
                      <strong className="erp-mono">{log.admin_code}</strong>{' '}
                      <span className="erp-hint">({log.admin_name})</span>
                    </td>
                    <td>
                      <span className="erp-badge erp-badge-accent">{log.action}</span>
                    </td>
                    <td className="erp-mono">{log.entity_ref || '—'}</td>
                    <td>{log.summary}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>
                    <div className="erp-empty-state">No admin audit events recorded yet.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
