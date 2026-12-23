// ============================================================
// 21. Sale & Purchase | Open sales and purchase pages
// ============================================================

const METHODS = ["Cash", "Bank transfer", "ABA", "Card"];

const INVOICE_TYPES = {
    sale: {
        prefix: "IN",
        group: "Customer",
        title: "Sale Invoice",
        no: "Sale No",
        party: "Customer",
        rep: "Sale Rep",
        add: "Add New Sale Invoice",
        priceLabel: "Price",
        price: "price",
        list: "sales"
    },
    purchase: {
        prefix: "PO",
        group: "Supplier",
        title: "Purchase Invoice",
        no: "Purchase No",
        party: "Supplier",
        rep: "Buyer",
        add: "Add New Purchase Invoice",
        priceLabel: "Cost",
        price: "cost",
        list: "purchases"
    }
};

// Invoices 1 | Sale selected -> renderInvoicePage for sales.
function renderSale() {
    renderInvoicePage("sale");
}

// Invoices 1 | Purchase selected -> renderInvoicePage for purchases.
function renderPurchase() {
    renderInvoicePage("purchase");
}

// Invoices 2 | Choose renderInvoiceForm for editing or renderInvoiceList for history.
function renderInvoicePage(kind) {
    const draft = appState.currentInvoice;
    if (appState.invoicePageMode[kind] === "new" && draft && draft.kind === kind) {
        renderInvoiceForm(kind);
    } else {
        appState.invoicePageMode[kind] = "list";
        renderInvoiceList(kind);
    }
}

// ============================================================
// 22. Invoice list | Find and display invoices
// ============================================================

// List 1 | Mount the invoice list. renderApp calls refreshInvoiceTable after the shell.
function renderInvoiceList(kind) {
    // renderApp in app.js calls refreshInvoiceTable after mounting this page.
    const config = INVOICE_TYPES[kind];
    const state = appState.tablePagination[kind];
    mountTemplate("invoice-list-template");
    document.getElementById("invoice-search").value = state.search;
    document.getElementById("show-all").checked = state.showAll;
    document.getElementById("invoice-number-heading").textContent = config.no;
    document.getElementById("invoice-customer-or-supplier-heading").textContent = config.party;
}

// List 2 | filteredDocs -> buildInvoiceRow per record -> showTableRows -> renderPagination.
function refreshInvoiceTable() {
    const kind = appState.currentPage;
    const state = appState.tablePagination[kind];
    const invoices = filteredDocs(kind);
    const pageCount = Math.max(1, Math.ceil(invoices.length / state.perPage));

    if (state.page > pageCount) {
        state.page = pageCount;
    }

    let firstIndex = 0;
    let visibleInvoices = invoices;
    if (!state.showAll) {
        firstIndex = (state.page - 1) * state.perPage;
        visibleInvoices = invoices.slice(firstIndex, firstIndex + state.perPage);
    }

    const rows = [];
    for (let i = 0; i < visibleInvoices.length; i++) {
        const rowNumber = firstIndex + i + 1;
        rows.push(buildInvoiceRow(kind, visibleInvoices[i], rowNumber));
    }

    const message = "No " + INVOICE_TYPES[kind].title.toLowerCase() + "s found. Press New to create one.";
    showTableRows(document.getElementById("invoice-table-body"), rows, 8, message);
    renderPagination(kind, "invoice-pagination", invoices.length, pageCount);

    const container = document.getElementById("invoice-table-container");
    if (appState.openDropdownId) {
        container.style.paddingBottom = "120px";
    } else {
        container.style.paddingBottom = "0";
    }
}

// List 2a | Filter and sort with byNewest before returning the records.
function filteredDocs(kind) {
    const state = appState.tablePagination[kind];
    const searchText = (state.search || "").trim().toLowerCase();
    const invoiceType = INVOICE_TYPES[kind];
    const savedInvoices = inventoryData[invoiceType.list];
    const sortedInvoices = byNewest(savedInvoices);

    const results = [];
    for (let i = 0; i < sortedInvoices.length; i++) {
        const invoice = sortedInvoices[i];
        const refNo = invoice.refNo || "";
        const invoiceText = (invoice.ref + " " + invoice.party + " " + refNo).toLowerCase();

        if (invoiceText.includes(searchText)) {
            results.push(invoice);
        }
    }
    return results;
}

// List 2b | Build a record row and attach actions for later clicks.
function buildInvoiceRow(kind, invoice, rowNumber) {
    const row = document.createElement("tr");
    addTableCell(row, rowNumber, "idx");
    addDetailCell(row, invoice.ref, invoice.refNo);

    const itemCount = invoice.lines.length;
    let itemLabel = itemCount + " items";
    if (itemCount === 1) {
        itemLabel = "1 item";
    }
    const customer = addDetailCell(row, invoice.party, itemLabel);

    const method = document.createElement("span");
    method.className = "tag";
    if (invoice.payMethod) {
        method.textContent = invoice.payMethod;
    } else {
        method.textContent = "-No Data-";
    }
    customer.append(method);

    const productNames = [];
    for (let i = 0; i < invoice.lines.length; i++) {
        const line = invoice.lines[i];
        if (line.name) {
            productNames.push(line.name);
        } else {
            const product = findProduct(line.productId);
            if (product) {
                productNames.push(product.name);
            } else {
                productNames.push(line.productId);
            }
        }
    }
    addTableCell(row, productNames.join(", "));

    let dueDate = "";
    if (invoice.due) {
        dueDate = shortDate(invoice.due + "T12:00:00");
    }
    addDetailCell(row, shortDate(invoice.date + "T12:00:00"), dueDate);

    const isPaid = (invoice.paid >= invoice.total - 0.005);
    let statusText = "No Full Paid";
    let statusColor = "red";
    if (isPaid) {
        statusText = "Paid";
        statusColor = "green";
    }
    const total = addDetailCell(row, formatMoney(invoice.total), statusText, "num");
    total.lastElementChild.classList.add(statusColor);

    let byUser = "";
    if (invoice.by) {
        byUser = invoice.by.toLowerCase();
    }
    addDetailCell(row, shortDate(invoice.updatedAt), byUser);

    const actions = addTableCell(row, "", "num");
    if (appState.confirmDeleteId === kind + ":" + invoice.id) {
        const confirmation = confirmRowAction("Void?", "doc-void-yes", invoice.id);
        for (let i = 0; i < confirmation.length; i++) {
            actions.append(confirmation[i]);
        }
        return row;
    }

    const code = invoice.id;
    const menu = [createUiButton("View invoice", "doc-view", "", { code: code })];
    if (isAdmin()) {
        menu.push(document.createElement("hr"));
        menu.push(createUiButton("Void invoice", "doc-void", "danger", { code: code }));
    }
    actions.append(createActionsMenu(code, menu));
    return row;
}

// ============================================================
// 23. New invoice | Create a draft and select products
// ============================================================

// Draft 2 | Get reference, user and date -> return draft to startInvoice.
function newInvoice(kind) {
    const invoiceType = INVOICE_TYPES[kind];
    const savedInvoices = inventoryData[invoiceType.list];
    const reference = nextRef(invoiceType.prefix, savedInvoices);

    return {
        kind: kind,
        ref: reference,
        refNo: "",
        party: "",
        rep: getSignedInUser().name,
        date: dayStr(new Date()),
        due: "",
        memo: "",
        imemo: "",
        lines: [],
        payMethod: "Cash",
        payRef: "",
        discPct: "",
        discAmt: "",
        paid: "",
        paidTouched: false
    };
}

// Draft 1 | New invoice -> newInvoice -> optionally pickProduct.
function startInvoice(kind, productCode) {
    appState.invoicePageMode[kind] = "new";
    appState.currentInvoice = newInvoice(kind);
    appState.newLineItem = { productId: "", qty: "", um: "", price: "" };
    appState.newLineErrors = {};
    appState.productPicker = { isOpen: false, searchQuery: "" };

    if (productCode) {
        pickProduct(productCode, true);
    }
}

// Picker 3 | Product selected -> findProduct -> update selection -> renderApp.
function pickProduct(productCode, skipRender) {
    const product = findProduct(productCode);
    if (!product) {
        return;
    }

    const invoiceType = INVOICE_TYPES[appState.currentInvoice.kind];
    appState.newLineItem.productId = productCode;
    appState.newLineItem.um = product.unit;
    appState.newLineItem.price = product[invoiceType.price];
    appState.newLineItem.qty = "";
    appState.newLineErrors = {};
    appState.productPicker = { isOpen: false, searchQuery: "" };

    if (!skipRender) {
        renderApp();
        const quantityInput = document.getElementById("invoice-entry-quantity");
        if (quantityInput) {
            quantityInput.focus();
        }
    }
}

// Picker 1 | Open picker -> renderPickList.
function openInvoiceProductPicker() {
    if (appState.productPicker.isOpen) {
        return;
    }
    appState.productPicker = { isOpen: true, searchQuery: "" };
    document.getElementById("invoice-product-picker-search").value = "";
    document.getElementById("invoice-lines-wrap").style.minHeight = "320px";
    renderPickList();
}

// Refresh the list of products available for an invoice.
// Picker 2 | If open, buildProductPickerRows -> replaceElementChildren.
function renderPickList() {
    const el = document.getElementById("invoice-product-picker-results");
    if (!el) {
        return;
    }
    el.hidden = !appState.productPicker.isOpen;
    if (appState.productPicker.isOpen) {
        replaceElementChildren(el, buildProductPickerRows());
    } else {
        el.replaceChildren();
    }
}

// ============================================================
// 24. Totals | Calculate line amounts and invoice totals
// ============================================================

// Totals 3 | Return a rounded line amount to the calculation or display.
function lineAmount(line) {
    const quantity = parseFloat(line.qty) || 0;
    const unitPrice = parseFloat(line.price) || 0;
    const discountPercent = parseFloat(line.disc) || 0;
    const lineTotal = quantity * unitPrice;
    return roundMoney(lineTotal * (1 - discountPercent / 100));
}

// Totals 2 | Call lineAmount for each item -> round totals -> return to the caller.
function calcInvoice(invoice) {
    let unroundedSubtotal = 0;
    for (let i = 0; i < invoice.lines.length; i++) {
        unroundedSubtotal = unroundedSubtotal + lineAmount(invoice.lines[i]);
    }
    const subtotal = roundMoney(unroundedSubtotal);

    const discountPercent = parseFloat(invoice.discPct);
    const discountAmount = parseFloat(invoice.discAmt);
    let discount = 0;

    if (!Number.isNaN(discountAmount)) {
        discount = discountAmount;
    } else if (!Number.isNaN(discountPercent)) {
        discount = roundMoney(subtotal * discountPercent / 100);
    }
    if (discount > subtotal) {
        discount = subtotal;
    }

    const grandTotal = roundMoney(subtotal - discount);
    let paidAmount = grandTotal;
    if (invoice.paidTouched) {
        paidAmount = parseFloat(invoice.paid) || 0;
    }

    return {
        sub: subtotal,
        disc: discount,
        total: grandTotal,
        paid: paidAmount
    };
}

// Totals 1 | Form render or edit -> calcInvoice -> update displayed amounts.
function updateTotals() {
    const inv = appState.currentInvoice;
    const t = calcInvoice(inv);
    const activeElement = document.activeElement;
    const full = (t.paid >= t.total - 0.005);

    for (let i = 0; i < inv.lines.length; i++) {
        const el = document.getElementById("invoice-line-amount-" + i);
        if (el) {
            el.textContent = formatMoney(lineAmount(inv.lines[i]));
        }
    }

    if (document.getElementById("invoice-subtotal")) {
        document.getElementById("invoice-subtotal").value = t.sub.toFixed(2);
    }
    if (document.getElementById("invoice-grand-total")) {
        document.getElementById("invoice-grand-total").value = t.total.toFixed(2);
    }

    const paidInput = document.getElementById("invoice-paid-amount");
    if (paidInput && activeElement !== paidInput && !inv.paidTouched) {
        paidInput.value = t.paid.toFixed(2);
    }

    const discPctInput = document.getElementById("invoice-discount-percent");
    if (discPctInput && activeElement !== discPctInput) {
        discPctInput.value = inv.discPct;
    }

    const discAmtInput = document.getElementById("invoice-discount-amount");
    if (discAmtInput && activeElement !== discAmtInput) {
        discAmtInput.value = inv.discAmt;
    }

    const statusElement = document.getElementById("invoice-payment-status");
    if (statusElement) {
        if (full) {
            statusElement.textContent = "Paid";
            statusElement.className = "pill good";
        } else {
            statusElement.textContent = "No Full Paid";
            statusElement.className = "pill warn";
        }
    }
}

// Copy an edited field into the current invoice draft.
// Draft edit 1 | Input or change event -> copy the field into the draft.
function setDraft(el) {
    const path = el.getAttribute("data-d");
    if (!path) {
        return false;
    }
    const parts = path.split(".");
    if (parts[0] === "inv" && appState.currentInvoice) {
        appState.currentInvoice[parts[1]] = el.value;
        return parts[0];
    }
    return false;
}

// ============================================================
// 25. Invoice form | Render the invoice editor and product picker
// ============================================================

// Invoice form 1 | Mount template -> buildInvoiceLine per item -> fillInvoiceEntry -> updateTotals.
function renderInvoiceForm(kind) {
    // updateTotals is in section 24. The form and picker helpers follow below.
    const inv = appState.currentInvoice;
    const config = INVOICE_TYPES[kind];
    mountTemplate("invoice-editor-template");

    const parties = [];
    const savedList = inventoryData[config.list];
    for (let i = 0; i < savedList.length; i++) {
        const party = savedList[i].party;
        if (!parties.includes(party)) {
            parties.push(party);
        }
    }

    const partyOptions = document.getElementById("invoice-customer-or-supplier-options");
    if (kind === "sale" && !parties.includes("Walk-in")) {
        partyOptions.append(new Option("Walk-in"));
    }
    for (let i = 0; i < parties.length; i++) {
        partyOptions.append(new Option(parties[i]));
    }

    const repSelect = document.getElementById("invoice-representative");
    repSelect.replaceChildren();
    const userKeys = Object.keys(USERS);
    for (let i = 0; i < userKeys.length; i++) {
        const user = USERS[userKeys[i]];
        repSelect.append(new Option(user.name));
    }
    repSelect.value = inv.rep;

    const methodSelect = document.getElementById("invoice-payment-method");
    methodSelect.replaceChildren();
    for (let i = 0; i < METHODS.length; i++) {
        methodSelect.append(new Option(METHODS[i]));
    }
    methodSelect.value = inv.payMethod;

    document.getElementById("invoice-number-label").textContent = config.no;
    document.getElementById("invoice-customer-or-supplier-label").textContent = config.party;
    document.getElementById("invoice-representative-label").textContent = config.rep;
    document.getElementById("invoice-memo-label").textContent = config.group + " Memo";
    document.getElementById("invoice-line-price-heading").textContent = config.priceLabel;

    document.getElementById("invoice-number").value = inv.ref;
    document.getElementById("invoice-reference-number").value = inv.refNo;
    document.getElementById("invoice-customer-or-supplier").value = inv.party;
    document.getElementById("invoice-transaction-date").value = inv.date;
    document.getElementById("invoice-due-date").value = inv.due;
    document.getElementById("invoice-memo").value = inv.memo;
    document.getElementById("invoice-internal-memo").value = inv.imemo;
    document.getElementById("invoice-payment-reference").value = inv.payRef;
    document.getElementById("invoice-paid-amount").value = inv.paid;

    document.getElementById("invoice-discount-amount").placeholder = inventoryData.settings.currency;
    if (appState.productPicker.isOpen) {
        document.getElementById("invoice-lines-wrap").style.minHeight = "320px";
    } else {
        document.getElementById("invoice-lines-wrap").style.minHeight = "0";
    }

    const invoiceRows = [];
    for (let i = 0; i < inv.lines.length; i++) {
        invoiceRows.push(buildInvoiceLine(inv.lines[i], i));
    }
    replaceElementChildren(document.getElementById("invoice-lines"), invoiceRows);

    fillInvoiceEntry(inv);
    updateTotals();
}

// Invoice form 3 | Fill selected product details and refresh the picker.
function fillInvoiceEntry(invoice) {
    const entry = appState.newLineItem;
    let product = null;
    if (entry.productId) {
        product = findProduct(entry.productId);
    }
    const entryError = appState.newLineErrors;
    const priceLabel = INVOICE_TYPES[invoice.kind].priceLabel;

    document.getElementById("invoice-entry-number").textContent = invoice.lines.length + 1;

    let searchValue = "";
    if (appState.productPicker.isOpen) {
        searchValue = appState.productPicker.searchQuery;
    } else if (product) {
        searchValue = product.productId + " · " + product.name;
    }
    document.getElementById("invoice-product-picker-search").value = searchValue;

    if (product) {
        document.getElementById("invoice-entry-product-name").textContent = product.name;
        document.getElementById("invoice-entry-product-note").textContent = product.note || "";
    } else {
        document.getElementById("invoice-entry-product-name").textContent = "";
        document.getElementById("invoice-entry-product-note").textContent = "";
    }

    document.getElementById("invoice-entry-quantity").value = entry.qty;
    document.getElementById("invoice-entry-price").value = entry.price;
    document.getElementById("invoice-entry-price").setAttribute("aria-label", priceLabel);

    const unit = document.getElementById("invoice-entry-unit");
    unit.replaceChildren(new Option("---Please select---", ""));
    for (let i = 0; i < UNITS.length; i++) {
        unit.append(new Option(UNITS[i]));
    }
    unit.value = entry.um;
    document.getElementById("invoice-entry-amount").textContent = formatMoney(0);

    const messages = {
        "invoice-entry-product-error": entryError.product ? "Product is required!" : "",
        "invoice-entry-quantity-error": entryError.qty || "",
        "invoice-entry-unit-error": entryError.um ? "Um is required!" : "",
        "invoice-entry-price-error": entryError.price ? priceLabel + " is required!" : ""
    };

    const errorIds = Object.keys(messages);
    for (let i = 0; i < errorIds.length; i++) {
        const errorId = errorIds[i];
        const message = messages[errorId];
        const errorElement = document.getElementById(errorId);
        errorElement.textContent = message;
        errorElement.hidden = !message;
    }

    putIcon(document.getElementById("invoice-add-line"), "check");
    putIcon(document.getElementById("invoice-clear-line"), "close");
    renderPickList();
}

// Picker 2a | Return product buttons to renderPickList.
function buildProductPickerRows() {
    const query = appState.productPicker.searchQuery.trim().toLowerCase();
    const matchedProducts = [];

    for (let i = 0; i < inventoryData.products.length; i++) {
        const product = inventoryData.products[i];
        const searchText = (product.productId + " " + product.name + " " + (product.barcode || "") + " " + (product.brand || "")).toLowerCase();
        if (searchText.includes(query)) {
            matchedProducts.push(product);
            if (matchedProducts.length >= 40) {
                break;
            }
        }
    }

    if (matchedProducts.length === 0) {
        const empty = document.createElement("div");
        empty.className = "pk-empty";
        empty.textContent = "No product found.";
        return [empty];
    }

    const buttons = [];
    for (let i = 0; i < matchedProducts.length; i++) {
        const product = matchedProducts[i];
        const button = createUiButton("", "pk-pick", "pk-item", { code: product.productId });

        const thumbnail = document.createElement("div");
        thumbnail.className = "thumb";
        putIcon(thumbnail, "camera");

        const code = document.createElement("span");
        code.textContent = product.productId;
        const barcode = document.createElement("small");
        barcode.textContent = product.barcode || "-No Data-";
        code.append(barcode);

        const name = document.createElement("span");
        name.textContent = product.name;
        const details = document.createElement("small");
        details.textContent = product.note || "";
        if (appState.currentInvoice.kind === "sale") {
            details.append(" · stock " + product.quantity);
        }
        name.append(details);

        button.append(thumbnail, code, name);
        buttons.push(button);
    }
    return buttons;
}

// Invoice form 2 | Format one draft line and return its row.
function buildInvoiceLine(line, index) {
    const row = document.getElementById("invoice-line-template").content.firstElementChild.cloneNode(true);
    row.querySelector("[data-line-number]").textContent = index + 1;
    row.querySelector("[data-line-code]").textContent = line.productId;
    row.querySelector("[data-line-barcode]").textContent = line.barcode || "";
    row.querySelector("[data-line-name]").textContent = line.name;
    row.querySelector("[data-line-note]").textContent = line.note || "";

    const unit = row.querySelector('[data-line-field="um"]');
    unit.replaceChildren();
    for (let i = 0; i < UNITS.length; i++) {
        unit.append(new Option(UNITS[i]));
    }

    const inputs = row.querySelectorAll("[data-line-field]");
    for (let i = 0; i < inputs.length; i++) {
        const input = inputs[i];
        const field = input.dataset.lineField;
        input.dataset.line = index + "." + field;
        input.value = line[field];
    }

    const amount = row.querySelector("[data-line-amount]");
    amount.id = "invoice-line-amount-" + index;
    amount.textContent = formatMoney(lineAmount(line));

    row.querySelector('[data-act="line-rm"]').dataset.i = index;
    putIcon(row.querySelector('[data-act="line-rm"]'), "close");
    return row;
}

// ============================================================
// 26. Invoice lines | Add items and scan barcodes
// ============================================================

// Quantity 1 | Return the amount already used for addLine, scanProduct or checkInvoice.
function stockUsed(inv, code) {
    let sum = 0;
    for (let i = 0; i < inv.lines.length; i++) {
        if (inv.lines[i].productId === code) {
            sum = sum + (parseInt(inv.lines[i].qty, 10) || 0);
        }
    }
    return sum;
}

// Add line 1 | Add action -> findProduct -> check stock -> update draft -> renderApp.
function addLine() {
    const inv = appState.currentInvoice;
    const entry = appState.newLineItem;
    let product = null;
    const errors = {};
    const quantity = parseInt(entry.qty, 10);
    const price = parseFloat(entry.price);

    if (entry.productId) {
        product = findProduct(entry.productId);
    }
    if (!product) {
        errors.product = true;
    }

    if (isNaN(quantity) || quantity < 1) {
        errors.qty = "Qty is required!";
    } else if (product && inv.kind === "sale") {
        const used = stockUsed(inv, product.productId);
        if (used + quantity > product.quantity) {
            errors.qty = "Only " + (product.quantity - used) + " in stock";
        }
    }

    if (!entry.um) {
        errors.um = true;
    }
    if (isNaN(price) || price < 0 || entry.price === "") {
        errors.price = true;
    }

    appState.newLineErrors = errors;
    if (Object.keys(errors).length > 0) {
        renderApp();
        return;
    }

    let sameLine = null;
    for (let i = 0; i < inv.lines.length; i++) {
        const line = inv.lines[i];
        const disc = parseFloat(line.disc) || 0;
        if (line.productId === product.productId && line.um === entry.um && parseFloat(line.price) === price && disc === 0) {
            sameLine = line;
            break;
        }
    }

    if (sameLine) {
        sameLine.qty = (parseInt(sameLine.qty, 10) || 0) + quantity;
    } else {
        inv.lines.push({
            productId: product.productId,
            name: product.name,
            note: product.note,
            barcode: product.barcode,
            qty: quantity,
            um: entry.um,
            price: price,
            disc: 0
        });
    }

    appState.newLineItem = { productId: "", qty: "", um: "", price: "" };
    appState.newLineErrors = {};
    appState.productPicker = { isOpen: false, searchQuery: "" };
    renderApp();

    const picker = document.getElementById("invoice-product-picker-search");
    if (picker) {
        picker.focus();
    }
}

// Scan 1 | Keyboard scan -> match product -> check stock -> update draft or warn.
function scanProduct(text) {
    const searchText = text.trim().toLowerCase();
    const inv = appState.currentInvoice;
    const config = INVOICE_TYPES[inv.kind];
    if (!searchText) {
        return;
    }

    let product = null;
    for (let i = 0; i < inventoryData.products.length; i++) {
        const item = inventoryData.products[i];
        const productCode = item.productId.toLowerCase();
        const barcode = (item.barcode || "").toLowerCase();
        if (productCode === searchText || barcode === searchText) {
            product = item;
            break;
        }
    }

    if (!product) {
        toast('No product with code or barcode "' + text.trim() + '"');
        return;
    }

    if (inv.kind === "sale") {
        if (stockUsed(inv, product.productId) + 1 > product.quantity) {
            toast(product.name + ": only " + product.quantity + " in stock");
            return;
        }
    }

    const price = product[config.price];
    let sameLine = null;
    for (let i = 0; i < inv.lines.length; i++) {
        const line = inv.lines[i];
        const disc = parseFloat(line.disc) || 0;
        if (line.productId === product.productId && parseFloat(line.price) === price && disc === 0) {
            sameLine = line;
            break;
        }
    }

    if (sameLine) {
        sameLine.qty = (parseInt(sameLine.qty, 10) || 0) + 1;
    } else {
        inv.lines.push({
            productId: product.productId,
            name: product.name,
            note: product.note,
            barcode: product.barcode,
            qty: 1,
            um: product.unit,
            price: price,
            disc: 0
        });
    }

    renderApp();
    const scanInput = document.getElementById("invoice-product-scan");
    if (scanInput) {
        scanInput.focus();
    }
    toast("Added " + product.name);
}

// ============================================================
// 27. Checkout | Validate the invoice, update stock and save
// ============================================================

// Checkout 2 | Validate items and totals -> return to saveInvoice.
function checkInvoice(inv) {
    const c = INVOICE_TYPES[inv.kind];
    if (!inv.party.trim()) {
        return c.party + " is required.";
    }
    if (!inv.date) {
        return "Transaction date is required.";
    }
    if (inv.lines.length === 0) {
        return "Add at least one product line. Scan a code, or pick a product and press the check button.";
    }

    const codes = {};
    for (let i = 0; i < inv.lines.length; i++) {
        const l = inv.lines[i];
        const qty = parseInt(l.qty, 10);
        const price = parseFloat(l.price);
        const disc = parseFloat(l.disc) || 0;

        if (isNaN(qty) || qty < 1) {
            return "Line " + (i + 1) + ": quantity must be at least 1.";
        }
        if (isNaN(price) || price < 0) {
            return "Line " + (i + 1) + ": " + c.priceLabel.toLowerCase() + " must be 0 or more.";
        }
        if (disc < 0 || disc > 100) {
            return "Line " + (i + 1) + ": discount must be between 0 and 100.";
        }
        codes[l.productId] = true;
    }

    if (inv.kind === "sale") {
        for (const k in codes) {
            const p = findProduct(k);
            if (!p) {
                return "Product " + k + " no longer exists.";
            }
            if (stockUsed(inv, k) > p.quantity) {
                return "Not enough stock for " + p.name + ". Only " + p.quantity + " available.";
            }
        }
    }

    const t = calcInvoice(inv);
    if (t.paid < 0) {
        return "Paid amount must be 0 or more.";
    }
    return "";
}

// Checkout 3 | For each line, update quantity -> markProductUpdated -> logMovement.
function updateStockForInvoiceLine(line, kind, reference, transactionTime) {
    const product = findProduct(line.productId);
    const quantityBefore = product.quantity;
    let quantityChange = line.qty;
    let movementType = "PURCHASE";
    let reason = "Purchase " + reference;

    if (kind === "sale") {
        quantityChange = -line.qty;
        movementType = "SALE";
        reason = "Sale " + reference;
    } else {
        product.cost = line.price;
    }

    product.quantity = quantityBefore + quantityChange;
    markProductUpdated(product);
    logMovement(product, movementType, quantityChange, quantityBefore, product.quantity, reason, reference, "", transactionTime);
}

// Checkout 1 | checkInvoice -> prepare invoice -> updateStockForInvoiceLine -> saveInventory -> renderApp.
function saveInvoice(openAnotherInvoice) {
    const draft = appState.currentInvoice;
    const errorMessage = checkInvoice(draft);
    if (errorMessage) {
        showFormError("invoice-error", errorMessage);
        window.scrollTo(0, 0);
        return;
    }

    const kind = draft.kind;
    const invoiceType = INVOICE_TYPES[kind];
    const savedInvoices = inventoryData[invoiceType.list];
    const reference = nextRef(invoiceType.prefix, savedInvoices);
    const totals = calcInvoice(draft);
    const transactionTime = isoFor(draft.date);

    const lines = [];
    for (let i = 0; i < draft.lines.length; i++) {
        const line = draft.lines[i];
        lines.push({
            productId: line.productId,
            name: line.name,
            note: line.note,
            barcode: line.barcode,
            qty: parseInt(line.qty, 10),
            um: line.um,
            price: parseFloat(line.price),
            disc: parseFloat(line.disc) || 0,
            amount: lineAmount(line)
        });
    }

    let paymentStatus = "No Full Paid";
    if (totals.paid >= totals.total - 0.005) {
        paymentStatus = "Paid";
    }

    const savedInvoice = {
        id: nextId(savedInvoices),
        ref: reference,
        refNo: draft.refNo.trim(),
        party: draft.party.trim(),
        rep: draft.rep,
        date: draft.date,
        due: draft.due,
        memo: draft.memo.trim(),
        imemo: draft.imemo.trim(),
        lines: lines,
        subtotal: totals.sub,
        discount: totals.disc,
        total: totals.total,
        paid: totals.paid,
        payMethod: draft.payMethod,
        payRef: draft.payRef.trim(),
        status: paymentStatus,
        by: getSignedInUser().name,
        updatedAt: new Date().toISOString()
    };
    savedInvoices.push(savedInvoice);

    for (let i = 0; i < lines.length; i++) {
        updateStockForInvoiceLine(lines[i], kind, reference, transactionTime);
    }
    saveInventory();

    if (openAnotherInvoice) {
        startInvoice(kind);
        renderApp();
        toast(reference + " saved. New invoice ready.");
        return;
    }

    appState.invoicePageMode[kind] = "list";
    appState.currentInvoice = null;
    renderApp();
    toast(reference + " saved. Stock updated.");
}

// ============================================================
// 28. History | View or void an invoice
// ============================================================

// History 1 | View action -> renderApp -> renderOpenDialog -> display saved lines.
function renderInvoiceDialog() {
    const kind = appState.activeModal.kind;
    const invoiceId = appState.activeModal.doc;
    const config = INVOICE_TYPES[kind];
    const list = inventoryData[config.list];

    let invoice = null;
    for (let i = 0; i < list.length; i++) {
        if (list[i].id === invoiceId) {
            invoice = list[i];
            break;
        }
    }

    if (!invoice) {
        document.getElementById("modal-host").replaceChildren();
        return;
    }

    document.getElementById("invoice-dialog-title").textContent = config.title + " " + invoice.ref;
    document.getElementById("invoice-dialog-price").textContent = config.priceLabel;

    const facts = [
        [config.party, invoice.party],
        ["Transaction date", shortDate(invoice.date + "T12:00:00")],
        [config.rep, invoice.rep || ""]
    ];
    if (invoice.due) {
        facts.push(["Due Date", shortDate(invoice.due + "T12:00:00")]);
    }
    if (invoice.refNo) {
        facts.push(["Reference No", invoice.refNo]);
    }
    if (invoice.memo) {
        facts.push([config.group + " memo", invoice.memo]);
    }
    if (invoice.imemo) {
        facts.push(["Internal memo", invoice.imemo]);
    }

    const details = [];
    for (let i = 0; i < facts.length; i++) {
        const detail = document.createElement("div");
        const heading = document.createElement("span");
        heading.textContent = facts[i][0];
        detail.append(heading, facts[i][1]);
        details.push(detail);
    }
    replaceElementChildren(document.getElementById("invoice-dialog-details"), details);

    const rows = [];
    for (let i = 0; i < invoice.lines.length; i++) {
        const line = invoice.lines[i];
        const row = document.createElement("tr");
        addTableCell(row, i + 1);

        const product = addTableCell(row, line.name);
        const code = document.createElement("span");
        code.className = "muted small";
        code.textContent = line.productId;
        product.append(document.createElement("br"), code);

        addTableCell(row, line.qty + " " + line.um, "num");
        addTableCell(row, formatMoney(line.price), "num");
        addTableCell(row, line.disc + "%", "num");
        addTableCell(row, formatMoney(line.amount), "num");
        rows.push(row);
    }
    replaceElementChildren(document.getElementById("invoice-dialog-lines"), rows);

    document.getElementById("invoice-dialog-subtotal").textContent = formatMoney(invoice.subtotal);
    document.getElementById("invoice-dialog-discount").textContent = formatMoney(invoice.discount);
    document.getElementById("invoice-dialog-total").textContent = formatMoney(invoice.total);

    const isPaid = (invoice.paid >= invoice.total - 0.005);
    const payment = document.getElementById("invoice-dialog-payment");
    let reference = "";
    if (invoice.payRef) {
        reference = " (" + invoice.payRef + ")";
    }

    let badge = null;
    if (isPaid) {
        badge = createStockBadge({ cls: "good", label: "Paid" });
    } else {
        badge = createStockBadge({ cls: "warn", label: "No Full Paid" });
    }

    payment.append("Paid " + formatMoney(invoice.paid) + " by " + invoice.payMethod + reference + " · ", badge);
}

// Void 1 | Confirmation -> verify quantities -> reverse movements -> saveInventory -> renderApp.
function voidDoc(kind, id) {
    const c = INVOICE_TYPES[kind];
    const list = inventoryData[c.list];
    const isSale = (kind === "sale");

    let r = null;
    for (let i = 0; i < list.length; i++) {
        if (list[i].id === id) {
            r = list[i];
            break;
        }
    }
    if (!r) {
        return;
    }

    if (!isSale) {
        for (let i = 0; i < r.lines.length; i++) {
            const l = r.lines[i];
            const p = findProduct(l.productId);
            if (p && p.quantity - l.qty < 0) {
                toast("Cannot void " + r.ref + ": " + p.name + " would go below 0.");
                appState.confirmDeleteId = null;
                refreshCurrent();
                return;
            }
        }
    }

    for (let i = 0; i < r.lines.length; i++) {
        const ln = r.lines[i];
        const pr = findProduct(ln.productId);
        if (pr) {
            const before = pr.quantity;
            let change = -ln.qty;
            if (isSale) {
                change = ln.qty;
            }
            pr.quantity = before + change;
            markProductUpdated(pr);
            logMovement(pr, "ADJUST", change, before, pr.quantity, "Void " + r.ref, r.ref, "");
        }
    }

    const updatedList = [];
    for (let i = 0; i < list.length; i++) {
        if (list[i].id !== id) {
            updatedList.push(list[i]);
        }
    }
    inventoryData[c.list] = updatedList;

    appState.confirmDeleteId = null;
    saveInventory();
    renderApp();
    toast(r.ref + " voided. Stock restored.");
}
