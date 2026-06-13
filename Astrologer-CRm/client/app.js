const API = "http://localhost:5000/api";

let currentUser = null;
let authToken = null;
let allLeads = [];
let filteredLeads = [];
let deleteTargetId = null;
let currentPage = "dashboard";

(function init() {
  const savedToken = localStorage.getItem("astro_token");
  const savedUser = localStorage.getItem("astro_user");

  if (savedToken && savedUser) {
    authToken = savedToken;
    currentUser = JSON.parse(savedUser);
    showApp();
  } else {
    showAuth();
  }
})();

function switchTab(tab) {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const loginTab = document.getElementById("loginTab");
  const registerTab = document.getElementById("registerTab");

  clearAuthAlert();

  if (tab === "login") {
    loginForm.style.display = "block";
    registerForm.style.display = "none";
    loginTab.classList.add("active");
    registerTab.classList.remove("active");
  } else {
    loginForm.style.display = "none";
    registerForm.style.display = "block";
    loginTab.classList.remove("active");
    registerTab.classList.add("active");
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const btn = document.getElementById("loginBtn");

  btn.textContent = "Signing in...";
  btn.disabled = true;
  clearAuthAlert();

  try {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || "Login failed", "error");
      return;
    }

    saveSession(data.token, data.user);
    showApp();
    showToast("Welcome back, " + data.user.name + "! 🔮", "success");
  } catch (err) {
    showAuthAlert("Cannot connect to server. Make sure backend is running.", "error");
  } finally {
    btn.textContent = "Sign In →";
    btn.disabled = false;
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById("regName").value.trim();
  const phone = document.getElementById("regPhone").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const password = document.getElementById("regPassword").value;
  const btn = document.getElementById("registerBtn");

  btn.textContent = "Creating account...";
  btn.disabled = true;
  clearAuthAlert();

  try {
    const res = await fetch(`${API}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || "Registration failed", "error");
      return;
    }

    // Auto-login after registration
    saveSession(data.token, data.user);
    showApp();
    showToast("Account created! Welcome, " + data.user.name + " 🎉", "success");
  } catch (err) {
    showAuthAlert("Cannot connect to server. Make sure backend is running.", "error");
  } finally {
    btn.textContent = "Create Account →";
    btn.disabled = false;
  }
}

function handleLogout() {
  localStorage.removeItem("astro_token");
  localStorage.removeItem("astro_user");
  authToken = null;
  currentUser = null;
  allLeads = [];
  filteredLeads = [];

  document.getElementById("loginForm").reset();
  document.getElementById("registerForm").reset();
  switchTab("login");
  showAuth();
  showToast("Signed out successfully", "success");
}

function saveSession(token, user) {
  authToken = token;
  currentUser = user;
  localStorage.setItem("astro_token", token);
  localStorage.setItem("astro_user", JSON.stringify(user));
}

function showAuth() {
  document.getElementById("authPage").style.display = "flex";
  document.getElementById("app").style.display = "none";
}

function showApp() {
  document.getElementById("authPage").style.display = "none";
  document.getElementById("app").style.display = "flex";

  // Update sidebar user info
  if (currentUser) {
    document.getElementById("sidebarName").textContent = currentUser.name;
    document.getElementById("sidebarAvatar").textContent =
      currentUser.name.charAt(0).toUpperCase();
  }

  showPage("dashboard");
}

const pageMeta = {
  dashboard: { title: "Dashboard", subtitle: "Overview of your leads & clients" },
  leads: { title: "All Leads", subtitle: "Manage and track your client leads" },
  "add-lead": { title: "Add Lead", subtitle: "Register a new client lead" },
  about: { title: "About", subtitle: "Project information & tech stack" },
};

function showPage(page) {
  currentPage = page;

  // Hide all pages
  document.querySelectorAll(".page-section").forEach((s) => s.classList.remove("active"));
  // Deactivate all nav
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));

  // Activate target
  const section = document.getElementById("page-" + page);
  if (section) section.classList.add("active");

  const navBtn = document.getElementById("nav-" + page);
  if (navBtn) navBtn.classList.add("active");

  // Update topbar
  const meta = pageMeta[page] || { title: "AstroLeads", subtitle: "" };
  document.getElementById("pageTitle").textContent = meta.title;
  document.getElementById("pageSubtitle").textContent = meta.subtitle;

  // Load data for page
  if (page === "dashboard") loadDashboard();
  else if (page === "leads") loadLeads();
}

async function apiFetch(endpoint, options = {}) {
  const config = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
      ...options.headers,
    },
  };

  const res = await fetch(`${API}${endpoint}`, config);
  const data = await res.json();

  if (res.status === 401 || res.status === 403) {
    handleLogout();
    return null;
  }

  return { ok: res.ok, status: res.status, data };
}

async function loadDashboard() {
  try {
    const result = await apiFetch("/dashboard");
    if (!result || !result.ok) return;

    const { stats, recentLeads } = result.data;

    document.getElementById("stat-total").textContent = stats.total;
    document.getElementById("stat-new").textContent = stats.new;
    document.getElementById("stat-contacted").textContent = stats.contacted;
    document.getElementById("stat-interested").textContent = stats.interested;
    document.getElementById("stat-converted").textContent = stats.converted;
    document.getElementById("stat-lost").textContent = stats.lost;
    document.getElementById("totalBadge").textContent = stats.total + " Leads";

    renderRecentLeads(recentLeads);
  } catch (err) {
    console.error("Dashboard load error:", err);
  }
}

function renderRecentLeads(leads) {
  const container = document.getElementById("recentLeadsBody");

  if (!leads || leads.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🌟</div>
        <h3>No leads yet</h3>
        <p>Start adding your astrology clients to track them here</p>
        <button class="btn btn-primary btn-sm" style="width:auto" onclick="showPage('add-lead')">
          + Add First Lead
        </button>
      </div>`;
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Client</th>
          <th>Phone</th>
          <th>Birth Date</th>
          <th>Status</th>
          <th>Added</th>
        </tr>
      </thead>
      <tbody>
        ${leads
          .map(
            (l) => `
          <tr>
            <td>
              <div class="lead-name">${escHtml(l.name)}</div>
              <div class="lead-email">${escHtml(l.email || "—")}</div>
            </td>
            <td>${escHtml(l.phone)}</td>
            <td>${l.birthDate ? formatDate(l.birthDate) : "—"}</td>
            <td><span class="status-badge status-${l.status}">${l.status}</span></td>
            <td>${timeAgo(l.createdAt)}</td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
}

async function loadLeads() {
  document.getElementById("leadsTableBody").innerHTML = `
    <div class="loading"><div class="spinner"></div><p>Loading leads...</p></div>`;

  try {
    const result = await apiFetch("/leads");
    if (!result || !result.ok) return;

    allLeads = result.data;
    filteredLeads = [...allLeads];

    // Reset filters
    document.getElementById("searchInput").value = "";
    document.getElementById("statusFilter").value = "";

    renderLeadsTable(filteredLeads);
  } catch (err) {
    document.getElementById("leadsTableBody").innerHTML = `
      <div class="empty-state"><p>Failed to load leads. Please try again.</p></div>`;
  }
}

function renderLeadsTable(leads) {
  const container = document.getElementById("leadsTableBody");

  if (leads.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔍</div>
        <h3>No leads found</h3>
        <p>Try adjusting your search or add a new lead</p>
        <button class="btn btn-primary btn-sm" style="width:auto" onclick="showPage('add-lead')">
          + Add Lead
        </button>
      </div>`;
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Client</th>
          <th>Phone</th>
          <th>Birth Details</th>
          <th>Status</th>
          <th>Notes</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${leads
          .map(
            (l, i) => `
          <tr>
            <td style="color:var(--muted);font-size:0.78rem">${i + 1}</td>
            <td>
              <div class="lead-name">${escHtml(l.name)}</div>
              <div class="lead-email">${escHtml(l.email || "—")}</div>
            </td>
            <td>${escHtml(l.phone)}</td>
            <td style="font-size:0.8rem">
              ${l.birthDate ? formatDate(l.birthDate) : "—"}<br/>
              <span style="color:var(--muted)">${l.birthPlace || ""}</span>
            </td>
            <td>
              <select class="status-select" onchange="quickUpdateStatus('${l.id}', this.value)" data-id="${l.id}">
                <option value="New" ${l.status === "New" ? "selected" : ""}>New</option>
                <option value="Contacted" ${l.status === "Contacted" ? "selected" : ""}>Contacted</option>
                <option value="Interested" ${l.status === "Interested" ? "selected" : ""}>Interested</option>
                <option value="Converted" ${l.status === "Converted" ? "selected" : ""}>Converted</option>
                <option value="Lost" ${l.status === "Lost" ? "selected" : ""}>Lost</option>
              </select>
            </td>
            <td style="max-width:140px;font-size:0.8rem;color:var(--muted)">
              ${l.notes ? escHtml(l.notes.substring(0, 50)) + (l.notes.length > 50 ? "..." : "") : "—"}
            </td>
            <td>
              <div style="display:flex;gap:6px">
                <button class="btn btn-outline btn-sm" onclick="openEditModal('${l.id}')">✏️</button>
                <button class="btn btn-danger btn-sm" onclick="openDeleteModal('${l.id}', '${escHtml(l.name)}')">🗑️</button>
              </div>
            </td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
}

async function quickUpdateStatus(id, status) {
  try {
    const result = await apiFetch(`/leads/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });

    if (!result) return;

    if (result.ok) {
      // Update local state
      const idx = allLeads.findIndex((l) => l.id === id);
      if (idx !== -1) allLeads[idx].status = status;
      const fidx = filteredLeads.findIndex((l) => l.id === id);
      if (fidx !== -1) filteredLeads[fidx].status = status;

      showToast("Status updated to " + status, "success");
    } else {
      showToast(result.data.message || "Failed to update status", "error");
      // Reload to reset the dropdown
      loadLeads();
    }
  } catch (err) {
    showToast("Network error. Please try again.", "error");
    loadLeads();
  }
}

function filterLeads(query) {
  const statusVal = document.getElementById("statusFilter").value;
  applyFilters(query, statusVal);
}

function filterByStatus(status) {
  const searchVal = document.getElementById("searchInput").value;
  applyFilters(searchVal, status);
}

function applyFilters(query, status) {
  filteredLeads = allLeads.filter((l) => {
    const matchSearch =
      !query ||
      l.name.toLowerCase().includes(query.toLowerCase()) ||
      l.phone.includes(query) ||
      (l.email && l.email.toLowerCase().includes(query.toLowerCase())) ||
      (l.birthPlace && l.birthPlace.toLowerCase().includes(query.toLowerCase()));

    const matchStatus = !status || l.status === status;

    return matchSearch && matchStatus;
  });

  renderLeadsTable(filteredLeads);
}

async function handleAddLead(e) {
  e.preventDefault();
  const btn = document.getElementById("addLeadBtn");

  const payload = {
    name: document.getElementById("leadName").value.trim(),
    phone: document.getElementById("leadPhone").value.trim(),
    email: document.getElementById("leadEmail").value.trim(),
    birthDate: document.getElementById("leadBirthDate").value,
    birthTime: document.getElementById("leadBirthTime").value,
    birthPlace: document.getElementById("leadBirthPlace").value.trim(),
    notes: document.getElementById("leadNotes").value.trim(),
    status: document.getElementById("leadStatus").value,
  };

  btn.textContent = "Saving...";
  btn.disabled = true;
  clearAlert("addLeadAlert");

  try {
    const result = await apiFetch("/leads", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!result) return;

    if (result.ok) {
      document.getElementById("addLeadForm").reset();
      showToast("Lead added successfully! 🌟", "success");
      showPage("leads");
    } else {
      showAlert("addLeadAlert", result.data.message || "Failed to add lead", "error");
    }
  } catch (err) {
    showAlert("addLeadAlert", "Network error. Please try again.", "error");
  } finally {
    btn.textContent = "Save Lead";
    btn.disabled = false;
  }
}

function openEditModal(id) {
  const lead = allLeads.find((l) => l.id === id);
  if (!lead) return;

  document.getElementById("editLeadId").value = lead.id;
  document.getElementById("editLeadName").value = lead.name;
  document.getElementById("editLeadPhone").value = lead.phone;
  document.getElementById("editLeadEmail").value = lead.email || "";
  document.getElementById("editLeadBirthDate").value = lead.birthDate || "";
  document.getElementById("editLeadBirthTime").value = lead.birthTime || "";
  document.getElementById("editLeadBirthPlace").value = lead.birthPlace || "";
  document.getElementById("editLeadNotes").value = lead.notes || "";
  document.getElementById("editLeadStatus").value = lead.status;

  clearAlert("editAlert");
  document.getElementById("editModal").classList.add("open");
}

function closeEditModal() {
  document.getElementById("editModal").classList.remove("open");
}

async function handleEditLead(e) {
  e.preventDefault();
  const id = document.getElementById("editLeadId").value;

  const payload = {
    name: document.getElementById("editLeadName").value.trim(),
    phone: document.getElementById("editLeadPhone").value.trim(),
    email: document.getElementById("editLeadEmail").value.trim(),
    birthDate: document.getElementById("editLeadBirthDate").value,
    birthTime: document.getElementById("editLeadBirthTime").value,
    birthPlace: document.getElementById("editLeadBirthPlace").value.trim(),
    notes: document.getElementById("editLeadNotes").value.trim(),
    status: document.getElementById("editLeadStatus").value,
  };

  clearAlert("editAlert");

  try {
    const result = await apiFetch(`/leads/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    if (!result) return;

    if (result.ok) {
      // Update local state
      const idx = allLeads.findIndex((l) => l.id === id);
      if (idx !== -1) allLeads[idx] = result.data;
      filteredLeads = [...allLeads];

      closeEditModal();
      renderLeadsTable(filteredLeads);
      showToast("Lead updated successfully ✅", "success");
    } else {
      showAlert("editAlert", result.data.message || "Failed to update lead", "error");
    }
  } catch (err) {
    showAlert("editAlert", "Network error. Please try again.", "error");
  }
}

function openDeleteModal(id, name) {
  deleteTargetId = id;
  document.getElementById("deleteLeadName").textContent = name;
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  deleteTargetId = null;
  document.getElementById("deleteModal").classList.remove("open");
}

async function confirmDelete() {
  if (!deleteTargetId) return;

  try {
    const result = await apiFetch(`/leads/${deleteTargetId}`, {
      method: "DELETE",
    });

    if (!result) return;

    if (result.ok) {
      allLeads = allLeads.filter((l) => l.id !== deleteTargetId);
      filteredLeads = filteredLeads.filter((l) => l.id !== deleteTargetId);
      closeDeleteModal();
      renderLeadsTable(filteredLeads);
      showToast("Lead deleted", "success");
    } else {
      closeDeleteModal();
      showToast(result.data.message || "Failed to delete lead", "error");
    }
  } catch (err) {
    closeDeleteModal();
    showToast("Network error. Please try again.", "error");
  }
}

function showAuthAlert(msg, type) {
  const el = document.getElementById("authAlert");
  el.textContent = msg;
  el.className = `alert show alert-${type}`;
}

function clearAuthAlert() {
  const el = document.getElementById("authAlert");
  el.className = "alert";
  el.textContent = "";
}

function showAlert(id, msg, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `alert show alert-${type}`;
}

function clearAlert(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = "alert";
  el.textContent = "";
}

let toastTimer;
function showToast(msg, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = (type === "success" ? "✅ " : "❌ ") + msg;
  toast.className = `toast show toast-${type}`;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.className = "toast";
  }, 3500);
}

function escHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function timeAgo(dateStr) {
  if (!dateStr) return "—";
  const now = new Date();
  const then = new Date(dateStr);
  const diff = Math.floor((now - then) / 1000);

  if (diff < 60) return "Just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  return Math.floor(diff / 86400) + "d ago";
}

// Close modals on overlay click
document.getElementById("editModal").addEventListener("click", function (e) {
  if (e.target === this) closeEditModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

// Keyboard ESC close modals
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeEditModal();
    closeDeleteModal();
  }
});