// Numbers restart for each action. A letter marks a substep, such as Reports 3a.
// Follow -> to the next call. A shared function returns to the code that called it.
// Startup: DOMContentLoaded -> startInventoryApp -> loadInventory -> loadSession -> renderApp.
// Login: click or Enter -> runForm -> doLogin -> setSession on success -> renderApp.
// Navigation: click -> navigateToPage -> renderApp -> selected page -> renderShell -> renderOpenDialog.

// ============================================================
// 01. Login & Logout | Manage sign-in, sign-out and the current session
// ============================================================

const SESSION_KEY = "inventory_session";

// Demo accounts only. These credentials are visible in the browser.
const USERS = {
    admin: { password: "admin123", name: "Admin User", role: "Admin" },
    staff: { password: "staff123", name: "Staff User", role: "Staff" }
};

let session = null;

// Restore a known username from this tab after a refresh.
// Startup 4 | After loadInventory, restore the session before renderApp.
function loadSession() {
    try {
        const username = sessionStorage.getItem(SESSION_KEY);
        if (username && USERS[username]) {
            session = username;
        }
    } catch (error) {
        session = null;
    }
}

// Update the current session. Pass null to sign out and remove the saved username.
// Login 4 / Logout 2 | Store or clear the session, then return to the caller for renderApp.
function setSession(username) {
    session = username;
    try {
        if (username) {
            //key value
            sessionStorage.setItem(SESSION_KEY, username);
        } else {
            //key
            sessionStorage.removeItem(SESSION_KEY);
        }
    } catch (error) {
        // Keep the session in memory if the browser blocks storage.
    }
}

// Return the demo account for the current username.
// User 1 | Resolve the session user for isAdmin, renderShell or record updates.
function getSignedInUser() {
    return USERS[session];
}

// Check whether the signed-in account has the Admin role.
// Access 2 | Ask getSignedInUser for the role, then return the permission check.
function isAdmin() {
    if (!session) {
        return false;
    }
    const user = getSignedInUser();
    if (user.role === "Admin") {
        return true;
    } else {
        return false;
    }
}

const passwordField = document.getElementById("login-password");
const passwordButton = document.getElementById("toggle-password");

// Show or hide the password without changing the typed value.
// Password 2 | Update the field and button. renderApp also calls this to hide the password.
function setPasswordVisible(visible) {
    passwordField.type = visible ? "text" : "password";
    passwordButton.setAttribute("aria-label", visible ? "Hide password" : "Show password");
}

// Password 1 | Eye button click -> setPasswordVisible.
passwordButton.addEventListener("click", function () {
    setPasswordVisible(passwordField.type === "password");
});

// Check the login form and open the dashboard only if both credentials match.
// Login 3 | runForm -> check credentials. Failure -> renderApp. Success -> setSession.
function doLogin() {
    const usernameInput = document.getElementById("login-username");
    const username = usernameInput.value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;
    //object that store all web's state
    //name not to lowercase
    appState.savedLoginUsername = usernameInput.value.trim();

    //user or pw fail
    if (!username || !password) {
        appState.loginErrorMessage = "Enter your username and password.";
        renderApp();
        return;
    }

    const user = USERS[username];
    //search user not admin or staff no
    if (!user || user.password !== password) {
        appState.loginErrorMessage = "Wrong username or password.";
        renderApp();
        return;
    }

    setSession(username);
    appState.loginErrorMessage = "";
    appState.currentPage = "dashboard";
    renderApp();
    toast("Welcome, " + user.name);
}

// Logout 1 | handleAppClick -> clear the draft and session -> renderApp.
function signOut() {
    setSession(null);
    appState.savedLoginUsername = "";
    appState.loginErrorMessage = "";
    appState.currentInvoice = null;
    renderApp();
}

// ============================================================
// 02. App state | Track the current page, filters and open dialogs
// ============================================================

const STORE_NAME = "Stockroom";

const THEME_STORAGE_KEY = "stockroom_theme";

const ICONS = {
    dashboard: '<path d="M3 3h7v7H3zM14 3h7v4h-7zM14 11h7v10h-7zM3 14h7v7H3z"/>',
    product: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>',
    stock: '<path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4"/>',
    sale: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
    purchase: '<path d="M6 2L3 7v13h18V7l-3-5zM3 7h18M9 11a3 3 0 0 0 6 0"/>',
    report: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    setting: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6v2M12 16v2"/>',
    alert: '<path d="M12 3l10 18H2zM12 10v5M12 18h0"/>',
    x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    grid: '<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    caret: '<path d="M5 9l7 7 7-7"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.5-3h5L16 7"/><circle cx="12" cy="13.5" r="3.5"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>'
};

const PAGES = [
    ["dashboard", "Dashboard"],
    ["product", "Products"],
    ["sale", "Sale"],
    ["purchase", "Purchase"],
    ["report", "Report"],
    ["setting", "Setting"]
];

//App status
const appState = {
    
    currentPage: "dashboard",
    productSearchText: "",
    selectedCategory: "all",
    selectedStockStatus: "all",
    openDropdownId: null,
    activeModal: null,
    confirmDeleteId: null,

    tablePagination: {
        product: { page: 1, perPage: 10, showAll: false },
        sale: { page: 1, perPage: 10, showAll: false, search: "" },
        purchase: { page: 1, perPage: 10, showAll: false, search: "" }
    },

    invoicePageMode: { sale: "list", purchase: "list" },
    currentInvoice: null,
    newLineItem: null,
    newLineErrors: {},

    productPicker: { isOpen: false, searchQuery: "" },
    settingsMessage: "",
    confirmClearAllData: false,
    loginErrorMessage: "",
    savedLoginUsername: ""
};

// ============================================================
// 03. Theme | Apply and remember the selected color scheme
// ============================================================

// 1. Find both switches (login and header).
const themeSwitches = document.querySelectorAll("[data-theme-switch]");

// Theme 4 / 6 | Update the page and switches, then return to the caller.
function applyTheme(themeName) {
    // Set data-theme on <html> so CSS can apply the colors.
    document.documentElement.setAttribute("data-theme", themeName);
    const isDark = themeName === "dark";
    // Update both controls when the theme changes.
    for (const themeSwitch of themeSwitches) {
        themeSwitch.checked = isDark;
        const themeLabel = themeSwitch.closest("label").querySelector("[data-theme-label]");
        themeLabel.textContent = "Light mode";
        if (isDark) {
            themeLabel.textContent = "Dark mode";
        }
    }
}

// Theme 3 | DOMContentLoaded -> choose saved or system theme -> applyTheme.
function loadThemePreference() {
    let savedTheme = "";
    try {
        savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    } catch (error) {
        savedTheme = "";
    }

    if (savedTheme === "light" || savedTheme === "dark") {
        applyTheme(savedTheme);
        return;
    }

    const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (systemPrefersDark) {
        applyTheme("dark");
    } else {
        applyTheme("light");
    }
}

// Theme 5 | Switch change -> read checked -> applyTheme -> save the choice.
function saveThemePreference(event) {
    let chosenTheme = "light";
    // Off means light. On means dark.
    if (event.currentTarget.checked) {
        chosenTheme = "dark";
    }

    // 6. Update the page and both switches first.
    applyTheme(chosenTheme);
    // 7. Save the choice for the next visit.
    try {
        localStorage.setItem(THEME_STORAGE_KEY, chosenTheme);
    } catch (error) {
        // Ignore storage error
    }
}

// 2. Register the change listener on each switch. Step 5 runs later.
for (const themeSwitch of themeSwitches) {
    // addEventListener(eventType, callback)
    themeSwitch.addEventListener("change", saveThemePreference);
}

// ============================================================
// 04. Startup | Load inventory and session data before the first render
// ============================================================

// Load inventory and session data before displaying the requested page.
// Startup 2 | Set up icons -> await loadInventory -> loadSession -> select page -> renderApp.
async function startInventoryApp() {
    const brandIcons = document.querySelectorAll("[data-brand-icon]");
    for (let i = 0; i < brandIcons.length; i++) {
        putIcon(brandIcons[i], "box");
    }

    document.body.inert = true;
    try {
        await loadInventory();
        //storage.js
    } catch (error) {
        console.error(error);
        document.body.textContent = "Cannot load inventory.json. Open index.html with Live Server, check the JSON file and refresh.";
        return;
    } finally {
        document.body.inert = false;
    }
    loadSession();

    //slice() select (#product) slice(1) = start from index 1
    let requestedPage = location.hash.slice(1);
    if (requestedPage === "stock") {
        requestedPage = "product";
    }

    for (let i = 0; i < PAGES.length; i++) {
        if (PAGES[i][0] === requestedPage) {
            appState.currentPage = requestedPage;
            break;
        }
    }

    renderApp();
}

// Start after all eight scripts have loaded.
// Startup 1 | DOMContentLoaded -> loadThemePreference -> startInventoryApp.
document.addEventListener("DOMContentLoaded", function () {
    // 3. Start theme selection when the DOM is ready.
    loadThemePreference();
    startInventoryApp();
});

// ============================================================
// 05. Navigation | Show pages allowed for the current user
// ============================================================

// Show the login screen or the active page for the current user.
// Startup 5 / Navigation 3 | No session -> login. Otherwise -> pagesForRole -> page -> renderShell -> renderOpenDialog.
function renderApp() {
    //no user = null -> log in
    document.getElementById("login-page").hidden = Boolean(session);
    document.getElementById("dashboard-page").hidden = !session;

    //if user not login yet or signout
    if (!session) {
        document.getElementById("workspace-page").replaceChildren();
        document.getElementById("modal-host").replaceChildren();
        document.getElementById("login-username").value = appState.savedLoginUsername;
        passwordField.value = "";
        setPasswordVisible(false);
        document.getElementById("login-error").textContent = appState.loginErrorMessage;
        //error show , no error hidden
        document.getElementById("login-error").hidden = !appState.loginErrorMessage;
        return;
    }
    //array of page
    const allowedPages = pagesForRole();
    let isAllowed = false;
    for (let i = 0; i < allowedPages.length; i++) {
        if (allowedPages[i][0] === appState.currentPage) {
            isAllowed = true;
            break;
        }
    }
    //prevent staff from trying to use setting page
    if (!isAllowed) {
        appState.currentPage = "dashboard";
    }

    if (appState.currentPage === "dashboard") {
        renderDashboard();
    } else if (appState.currentPage === "product") {
        renderProducts();// products.js
    } else if (appState.currentPage === "sale") {
        renderSale();//transactions
    } else if (appState.currentPage === "purchase") {
        renderPurchase();//transactions
    } else if (appState.currentPage === "report") {
        renderReports();// reports.js
    } else if (appState.currentPage === "setting") {
        renderSettings();
    }

    renderShell();
    renderOpenDialog();

    if (appState.currentPage === "product") {
        refreshProductTable();
    }
    if ((appState.currentPage === "sale" || appState.currentPage === "purchase") && appState.invoicePageMode[appState.currentPage] === "list") {
        refreshInvoiceTable();
    }
}

// Return the menu entries available to the current user.
// Access 1 | renderApp or renderShell -> isAdmin -> return allowed pages.
function pagesForRole() {
    const allowedPages = [];
    for (let i = 0; i < PAGES.length; i++) {
        //["setting", "Setting"] [0] = "setting"
        const page = PAGES[i];
        //when true is not operate allowedPages
        if (page[0] === "setting" && !isAdmin()) {
            continue;
        }
        allowedPages.push(page);
    }
    return allowedPages;
}

// Update the sidebar, page title, user details(user avatar) and low-stock alert.
// Navigation 4 | After the page renders, update the menu, user and low-stock count.
function renderShell() {
    const lowStockCount = lowStock(inventoryData.products).length;
    const allowedPages = pagesForRole();// Return the menu entries available to the current user.
    const buttons = [];

    for (let i = 0; i < allowedPages.length; i++) {
        const pageId = allowedPages[i][0];
        const label = allowedPages[i][1];
        const isActive = (pageId === appState.currentPage);

        let activeClass = "";
        if (isActive) {
            activeClass = "on";
        }

        const button = createUiButton("", "nav", activeClass, { view: pageId });
        putIcon(button, pageId);
        button.append(label);

        if (isActive) {
            button.setAttribute("aria-current", "page");
        }
        if (pageId === "product" && lowStockCount > 0) {
            const badge = document.createElement("span");
            badge.className = "badge";
            badge.textContent = lowStockCount;
            button.append(badge);
        }
        buttons.push(button);
    }
    replaceElementChildren(document.getElementById("sidebar-menu"), buttons);

    // Account details come from section 01.
    const user = getSignedInUser();
    document.getElementById("user-avatar").textContent = user.name.charAt(0);
    document.getElementById("current-user").textContent = user.name;
    document.getElementById("user-role").textContent = user.role;

    const pageTitle = document.getElementById("page-title");
    if (appState.currentPage === "sale" || appState.currentPage === "purchase") {
        putIcon(pageTitle, "user");
    } else {
        putIcon(pageTitle, "grid");
    }

    for (let i = 0; i < PAGES.length; i++) {
        if (PAGES[i][0] === appState.currentPage) {
            pageTitle.append(PAGES[i][1]);
            break;
        }
    }

    const stockAlert = document.getElementById("stock-alert");
    stockAlert.hidden = (lowStockCount === 0);
    if (lowStockCount === 1) {
        stockAlert.textContent = "1 low-stock item";
    } else {
        stockAlert.textContent = lowStockCount + " low-stock items";
    }
}

// Display the dialog selected in the application state.
// Navigation 5 | Open the selected dialog if needed, then return for any table refresh.
function renderOpenDialog() {
    // Product and stock dialogs: products.js. Invoice dialog: transactions.js.
    const host = document.getElementById("modal-host");
    host.replaceChildren();
    if (!appState.activeModal) {
        return;
    }

    if (appState.activeModal.stockCode) {
        const tpl = document.getElementById("stock-dialog-template").content.cloneNode(true);
        host.append(tpl);
        renderStockDialog(appState.activeModal.stockCode);
    } else if (appState.activeModal.doc) {
        const tpl = document.getElementById("invoice-dialog-template").content.cloneNode(true);
        host.append(tpl);
        renderInvoiceDialog();
    } else {
        const tpl = document.getElementById("product-dialog-template").content.cloneNode(true);
        host.append(tpl);
        renderProductDialog();
    }
}

// Refresh the visible product or invoice table without rebuilding the page.
// Refresh 1 | A list changed -> refreshProductTable or refreshInvoiceTable.
function refreshCurrent() {
    if (appState.currentPage === "product" && document.getElementById("product-table-body")) {
        refreshProductTable();
    } else if ((appState.currentPage === "sale" || appState.currentPage === "purchase") && document.getElementById("invoice-table-body")) {
        refreshInvoiceTable();
    }
}

// Switch pages and clear temporary selections and dialogs.
// Navigation 2 | After a nav click, reset temporary state -> renderApp.
function navigateToPage(view) {
    appState.currentPage = view;
    appState.confirmDeleteId = null;
    appState.openDropdownId = null;
    appState.settingsMessage = "";
    appState.confirmClearAllData = false;
    appState.activeModal = null;
    appState.invoicePageMode = { sale: "list", purchase: "list" };
    appState.currentInvoice = null;
    appState.productPicker = { isOpen: false, searchQuery: "" };

    try {
        if (location.hash !== "#" + view) {
            location.hash = view;
        }
    } catch (error) {
        // Ignore hash error
    }

    renderApp();
    window.scrollTo(0, 0);
}

// Open or close mobile navigation and manage keyboard focus.
// Menu 2 | Click or Escape -> update the drawer and keyboard focus.
function setMobileMenuOpen(isOpen, restoreFocus) {
    if (restoreFocus === undefined) {
        restoreFocus = true;
    }
    const menuToggle = document.getElementById("mobile-menu-toggle");
    if (menuToggle.getAttribute("aria-expanded") === String(isOpen)) {
        return;
    }

    menuToggle.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
        document.getElementById("mobile-menu-close").focus();
    } else if (restoreFocus && menuToggle.getClientRects().length > 0) {
        menuToggle.focus();
    }
}

// ============================================================
// 09. Events | Route clicks, form submissions and keyboard input
// ============================================================

// Read data-form to choose the correct form handler.
// Login 2 / Product save 1 | Route the form to doLogin, saveStockMovement or saveProduct.
function runForm(form) {
    if (!form) {
        return;
    }
    const formName = form.getAttribute("data-form");
    if (formName === "login") {
        doLogin();
    } else if (formName === "stock") {
        saveStockMovement();
    } else if (formName === "product") {
        saveProduct();
    }
}

// Route button clicks using their data-act attributes.
// Click 1 | Start login, navigation, menu or filter actions based on data-act.
function handleAppClick(event) {
    const target = event.target;
    if (target.id === "modal") {
        appState.activeModal = null;
        renderApp();
        return;
    }

    if (appState.openDropdownId && !target.closest(".dd")) {
        appState.openDropdownId = null;
        refreshCurrent();
    }
    if (appState.productPicker.isOpen && !target.closest(".picker")) {
        appState.productPicker = { isOpen: false, searchQuery: "" };
        renderApp();
    }

    const button = target.closest("[data-act]");
    if (!button) {
        return;
    }

    const action = button.dataset.act;
    const code = button.dataset.code;
    const view = button.dataset.view;

    if (action === "toggle-mobile-menu") {
        setMobileMenuOpen(true);
    } else if (action === "close-mobile-menu") {
        setMobileMenuOpen(false);
    } else if (action === "nav") {
        setMobileMenuOpen(false);
        navigateToPage(view);
    } else if (action === "submit") {
        runForm(button.closest("form"));
    } else if (action === "logout") {
        setMobileMenuOpen(false, false);
        signOut();
    } else if (action === "goto") {
        navigateToPage(view);
        startInvoice(view, code);
        renderApp();
    } else if (action === "menu") {
        if (appState.openDropdownId === code) {
            appState.openDropdownId = null;
        } else {
            appState.openDropdownId = code;
        }
        refreshCurrent();
    } else if (action === "page") {
        const pageNumber = parseInt(button.dataset.p, 10);
        if (!Number.isNaN(pageNumber)) {
            appState.tablePagination[appState.currentPage].page = pageNumber;
            refreshCurrent();
        }
    } else if (action === "refresh") {
        resetListFilters();
    } else if (action === "view-movement-history") {
        navigateToPage("report");
        document.getElementById("movement-history-section").focus();
        document.getElementById("movement-history-section").scrollIntoView({ block: "start" });
    } else if (action === "adjust-stock") {
        appState.activeModal = { stockCode: code };
        appState.openDropdownId = null;
        renderApp();
        document.getElementById("stock-direction").focus();
    } else if (action === "add-product") {
        openProductEditor(null);
    } else if (action === "edit") {
        openProductEditor(code);
    } else if (action === "close-modal") {
        appState.activeModal = null;
        renderApp();
    } else if (action === "del") {
        // Delete 1 | Ask for confirmation before del-yes calls deleteProduct.
        appState.confirmDeleteId = code;
        appState.openDropdownId = null;
        refreshCurrent();
    } else if (action === "doc-void") {
        appState.confirmDeleteId = appState.currentPage + ":" + code;
        appState.openDropdownId = null;
        refreshCurrent();
    } else if (action === "del-no") {
        appState.confirmDeleteId = null;
        refreshCurrent();
    } else if (action === "del-yes") {
        deleteProduct(code);
    } else if (action === "doc-new") {
        startInvoice(appState.currentPage);
        renderApp();
        window.scrollTo(0, 0);
    } else if (action === "doc-view") {
        appState.activeModal = { kind: appState.currentPage, doc: parseInt(code, 10) };
        appState.openDropdownId = null;
        renderApp();
    } else if (action === "doc-void-yes") {
        if (isAdmin()) {
            voidDoc(appState.currentPage, parseInt(code, 10));
        }
    } else if (action === "pk-open") {
        openInvoiceProductPicker();
    } else if (action === "pk-pick") {
        pickProduct(code);
    } else if (action === "line-add") {
        addLine();
    } else if (action === "line-clear") {
        appState.newLineItem = { productId: "", qty: "", um: "", price: "" };
        appState.newLineErrors = {};
        appState.productPicker = { isOpen: false, searchQuery: "" };
        renderApp();
    } else if (action === "line-rm") {
        const index = parseInt(button.dataset.i, 10);
        appState.currentInvoice.lines.splice(index, 1);
        renderApp();
    } else if (action === "inv-save") {
        saveInvoice(false);
    } else if (action === "inv-save-new") {
        saveInvoice(true);
    } else if (action === "inv-cancel") {
        appState.invoicePageMode[appState.currentPage] = "list";
        appState.currentInvoice = null;
        renderApp();
        window.scrollTo(0, 0);
    } else if (action === "export-json") {
        exportInventoryJson();
    } else if (action === "import-json") {
        document.getElementById("settings-json-file").click();
    } else if (action === "load-json") {
        const text = document.getElementById("settings-json-editor").value;
        importInventoryJson(text);
    } else if (action === "reset-sample") {
        restoreSampleInventory();
    } else if (action === "clear-all") {
        // Clear 1 | Ask for confirmation before clear-yes calls clearInventory.
        appState.confirmClearAllData = true;
        renderApp();
    } else if (action === "clear-no") {
        appState.confirmClearAllData = false;
        renderApp();
    } else if (action === "clear-yes") {
        clearInventory();
    }
}

// Reset list filters when changing views.
// Filters 2 | Refresh action -> clear filters -> renderApp.
function resetListFilters() {
    appState.productSearchText = "";
    appState.selectedCategory = "all";
    appState.selectedStockStatus = "all";
    const currentList = appState.tablePagination[appState.currentPage];
    currentList.page = 1;
    if (currentList.search !== undefined) {
        currentList.search = "";
    }
    renderApp();
}

document.addEventListener("click", handleAppClick);

// Submit 1 | Prevent a page reload. Click and Enter use runForm separately.
document.addEventListener("submit", function (event) {
    event.preventDefault();
});

// Keyboard 1 | Enter can start login through runForm. Other keys depend on the active field.
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        if (appState.activeModal) {
            appState.activeModal = null;
            renderApp();
            return;
        }
        if (appState.productPicker.isOpen) {
            appState.productPicker.isOpen = false;
            appState.productPicker.searchQuery = "";
            renderApp();
            return;
        }
        setMobileMenuOpen(false);
    }

    if (event.key !== "Enter") {
        return;
    }

    const el = event.target;
    if (el.id === "invoice-product-scan") {
        event.preventDefault();
        const val = el.value;
        el.value = "";
        scanProduct(val);
        return;
    }

    if (el.id === "invoice-product-picker-search") {
        event.preventDefault();
        const q = appState.productPicker.searchQuery.trim().toLowerCase();
        for (let i = 0; i < inventoryData.products.length; i++) {
            const p = inventoryData.products[i];
            const text = (p.productId + " " + p.name + " " + (p.barcode || "")).toLowerCase();
            if (text.includes(q)) {
                pickProduct(p.productId);
                break;
            }
        }
        return;
    }

    if (el.closest && el.closest(".entry-row")) {
        event.preventDefault();
        addLine();
        return;
    }

    let form = null;
    if (el.closest) {
        form = el.closest("form[data-form]");
    }
    if (form && el.tagName !== "TEXTAREA" && el.tagName !== "BUTTON") {
        event.preventDefault();
        runForm(form);
    }
});

// Input 1 | Route edits to the matching list, invoice totals or draft field.
document.addEventListener("input", function (event) {
    const el = event.target;
    const id = el.id;

    if (id === "product-search") {
        appState.productSearchText = el.value;
        appState.tablePagination.product.page = 1;
        refreshProductTable();
        return;
    }
    if (id === "invoice-search") {
        appState.tablePagination[appState.currentPage].search = el.value;
        appState.tablePagination[appState.currentPage].page = 1;
        refreshInvoiceTable();
        return;
    }
    if (id === "invoice-product-picker-search") {
        appState.productPicker.searchQuery = el.value;
        appState.productPicker.isOpen = true;
        renderPickList();
        return;
    }

    const lineAttr = el.getAttribute("data-line");
    if (lineAttr) {
        const parts = lineAttr.split(".");
        const index = parseInt(parts[0], 10);
        const field = parts[1];
        appState.currentInvoice.lines[index][field] = el.value;
        updateTotals();
        return;
    }

    const entryAttr = el.getAttribute("data-entry");
    if (entryAttr) {
        appState.newLineItem[entryAttr] = el.value;
        return;
    }

    const discAttr = el.getAttribute("data-disc");
    if (discAttr) {
        const sub = calcInvoice(appState.currentInvoice).sub;
        if (discAttr === "pct") {
            appState.currentInvoice.discPct = el.value;
            if (el.value === "") {
                appState.currentInvoice.discAmt = "";
            } else {
                const pct = parseFloat(el.value) || 0;
                appState.currentInvoice.discAmt = String(roundMoney(sub * pct / 100));
            }
        } else {
            appState.currentInvoice.discAmt = el.value;
            if (el.value === "" || sub <= 0) {
                appState.currentInvoice.discPct = "";
            } else {
                const amt = parseFloat(el.value) || 0;
                appState.currentInvoice.discPct = String(roundMoney(amt / sub * 100));
            }
        }
        updateTotals();
        return;
    }

    if (el.getAttribute("data-paid")) {
        appState.currentInvoice.paid = el.value;
        appState.currentInvoice.paidTouched = true;
        updateTotals();
        return;
    }

    setDraft(el);
});

// Change 1 / File import 1 | Route the changed control. File selection starts a reader.
document.addEventListener("change", function (event) {
    const el = event.target;
    const id = el.id;

    if (id === "product-sort") {
        sortBy = el.value;
        appState.tablePagination.product.page = 1;
        refreshProductTable();
    } else if (id === "product-category-filter") {
        appState.selectedCategory = el.value;
        appState.tablePagination.product.page = 1;
        refreshProductTable();
    } else if (id === "product-stock-filter") {
        appState.selectedStockStatus = el.value;
        appState.tablePagination.product.page = 1;
        refreshProductTable();
    } else if (id === "show-all") {
        appState.tablePagination[appState.currentPage].showAll = el.checked;
        appState.tablePagination[appState.currentPage].page = 1;
        refreshCurrent();
    } else if (id === "per-page") {
        appState.tablePagination[appState.currentPage].perPage = parseInt(el.value, 10);
        appState.tablePagination[appState.currentPage].page = 1;
        refreshCurrent();
    } else if (id === "settings-json-file") {
        const file = el.files[0];
        if (!file) {
            return;
        }
        const reader = new FileReader();
        // File import 2 | Once the file is read, pass its text to importInventoryJson.
        reader.onload = function () {
            importInventoryJson(String(reader.result));
        };
        reader.readAsText(file);
    } else if (el.getAttribute("data-line")) {
        const parts = el.getAttribute("data-line").split(".");
        const index = parseInt(parts[0], 10);
        appState.currentInvoice.lines[index][parts[1]] = el.value;
        updateTotals();
    } else if (el.getAttribute("data-entry")) {
        appState.newLineItem[el.getAttribute("data-entry")] = el.value;
    } else {
        setDraft(el);
    }
});
