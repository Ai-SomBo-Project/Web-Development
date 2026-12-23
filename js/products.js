// ============================================================
// 17. Products | Search, filter, sort and display products
// ============================================================

let sortBy = "code";

// Products 1 | renderApp -> mount the page -> categories. After the shell, refreshProductTable fills the rows.
function renderProducts() {
    // renderApp in app.js calls refreshProductTable after mounting this page.
    mountTemplate("products-template");
    document.getElementById("product-search").value = appState.productSearchText;
    document.getElementById("show-all").checked = appState.tablePagination.product.showAll;

    const options = [new Option("All categories", "all")];
    const allCategories = categories();
    for (let i = 0; i < allCategories.length; i++) {
        options.push(new Option(allCategories[i], allCategories[i]));
    }

    replaceElementChildren(document.getElementById("product-category-filter"), options);
    document.getElementById("product-category-filter").value = appState.selectedCategory;
    document.getElementById("product-stock-filter").value = appState.selectedStockStatus;
    document.getElementById("product-sort").value = sortBy;
}

// Products 1a | Return category options to the page or product dialog.
function categories() {
    const seen = {};
    const list = [];
    for (let i = 0; i < inventoryData.products.length; i++) {
        const category = inventoryData.products[i].category;
        if (category && !seen[category]) {
            seen[category] = true;
            list.push(category);
        }
    }
    list.sort();
    return list;
}

// Products 2 | filteredProducts -> buildProductRow per item -> showTableRows -> renderPagination.
function refreshProductTable() {
    const state = appState.tablePagination.product;
    const products = filteredProducts();
    const pageCount = Math.max(1, Math.ceil(products.length / state.perPage));

    if (state.page > pageCount) {
        state.page = pageCount;
    }

    let firstIndex = 0;
    let visibleProducts = products;
    if (!state.showAll) {
        firstIndex = (state.page - 1) * state.perPage;
        visibleProducts = products.slice(firstIndex, firstIndex + state.perPage);
    }

    const rows = [];
    for (let i = 0; i < visibleProducts.length; i++) {
        const rowNumber = firstIndex + i + 1;
        const row = buildProductRow(visibleProducts[i], rowNumber);
        rows.push(row);
    }

    const tableBody = document.getElementById("product-table-body");
    showTableRows(tableBody, rows, 11, "No products match. Change the search or filters, or press New.");
    renderPagination("product", "product-pagination", products.length, pageCount);

    const container = document.getElementById("product-table-container");
    if (appState.openDropdownId) {
        container.style.paddingBottom = "170px";
    } else {
        container.style.paddingBottom = "0";
    }
}

// Products 3 | Apply filters and sort before returning rows to refreshProductTable.
function filteredProducts() {
    const searchText = appState.productSearchText.trim().toLowerCase();
    const matchingProducts = [];

    for (let i = 0; i < inventoryData.products.length; i++) {
        const product = inventoryData.products[i];
        const barcode = product.barcode || "";
        const brand = product.brand || "";
        const productText = (product.productId + " " + product.name + " " + barcode + " " + brand).toLowerCase();

        const matchesSearch = productText.includes(searchText);
        let matchesCategory = false;
        if (appState.selectedCategory === "all" || product.category === appState.selectedCategory) {
            matchesCategory = true;
        }

        let matchesStatus = true;
        if (appState.selectedStockStatus === "low") {
            matchesStatus = (product.quantity <= product.minStock);
        } else if (appState.selectedStockStatus === "out") {
            matchesStatus = (product.quantity === 0);
        }

        if (matchesSearch && matchesCategory && matchesStatus) {
            matchingProducts.push(product);
        }
    }

    // Products 3a | Compare two products using the selected sort order.
    matchingProducts.sort(function (firstProduct, secondProduct) {
        if (sortBy === "quantity") {
            return firstProduct.quantity - secondProduct.quantity;
        }
        if (sortBy === "price") {
            return secondProduct.price - firstProduct.price;
        }
        if (sortBy === "name") {
            return firstProduct.name.localeCompare(secondProduct.name);
        }
        return firstProduct.productId.localeCompare(secondProduct.productId);
    });

    return matchingProducts;
}

// Products 4 | Return one row and its actions to refreshProductTable.
function buildProductRow(product, rowNumber) {
    const row = document.createElement("tr");
    addTableCell(row, rowNumber, "idx");

    const thumbnail = document.createElement("div");
    thumbnail.className = "thumb";
    thumbnail.title = "No image";
    putIcon(thumbnail, "camera");
    const thumbCell = addTableCell(row);
    thumbCell.append(thumbnail);

    addDetailCell(row, product.productId, product.barcode);
    addDetailCell(row, product.name, product.note);

    let productType = product.type;
    if (!productType) {
        productType = "Inventory";
    }
    addDetailCell(row, product.category, productType);

    let brandName = product.brand;
    if (!brandName) {
        brandName = "-No Data-";
    }
    addDetailCell(row, brandName, "");

    addDetailCell(row, formatMoney(product.price), product.unit, "num");
    addDetailCell(row, product.quantity, "Min " + product.minStock, "num");

    const statusBadge = createStockBadge(getStockStatus(product));
    const statusCell = addTableCell(row);
    statusCell.append(statusBadge);

    let updatedBy = "";
    if (product.updatedBy) {
        updatedBy = product.updatedBy.toLowerCase();
    }
    addDetailCell(row, shortDate(product.updatedAt), updatedBy);

    const actions = addTableCell(row, "", "num");
    const code = product.productId;

    if (appState.confirmDeleteId === code) {
        const confirmation = confirmRowAction("Delete?", "del-yes", code);
        for (let i = 0; i < confirmation.length; i++) {
            actions.append(confirmation[i]);
        }
        return row;
    }

    const menu = [
        createUiButton("Stock In/Out", "adjust-stock", "", { code: code }),
        createUiButton("Edit product", "edit", "", { code: code }),
        createUiButton("New sale", "goto", "", { code: code, view: "sale" }),
        createUiButton("New purchase", "goto", "", { code: code, view: "purchase" })
    ];

    if (isAdmin()) {
        menu.push(document.createElement("hr"));
        menu.push(createUiButton("Delete", "del", "danger", { code: code }));
    }

    actions.append(createActionsMenu(code, menu));
    return row;
}

// ============================================================
// 18. Product CRUD | Add, edit and delete products
// ============================================================

// Editor 3 | For a new product, return the next code to renderProductDialog.
function nextCode() {
    let max = 0;
    for (let i = 0; i < inventoryData.products.length; i++) {
        const id = inventoryData.products[i].productId;
        const match = /^PR-(\d{3})$/.exec(id);
        if (match) {
            const num = parseInt(match[1], 10);
            if (num > max) {
                max = num;
            }
        }
    }
    const n = max + 1;
    if (n < 10) {
        return "PR-00" + n;
    } else if (n < 100) {
        return "PR-0" + n;
    } else {
        return "PR-" + n;
    }
}

// Product save 3 | Record who changed the product. Stock and invoice updates reuse this step.
function markProductUpdated(product) {
    product.updatedAt = new Date().toISOString();
    const currentUser = getSignedInUser();
    product.updatedBy = currentUser.name;
}

// Editor 2 | renderOpenDialog -> findProduct or nextCode -> fill the form.
function renderProductDialog() {
    let editing = null;
    if (appState.activeModal.code) {
        editing = findProduct(appState.activeModal.code);
    }

    let product = editing;
    if (!product) {
        product = {
            productId: nextCode(),
            unit: "Pcs",
            quantity: 0,
            minStock: 5
        };
    }

    const fields = {
        "product-form-code": "productId",
        "product-form-barcode": "barcode",
        "product-form-name": "name",
        "product-form-note": "note",
        "product-form-category": "category",
        "product-form-brand": "brand",
        "product-form-price": "price",
        "product-form-cost": "cost",
        "product-form-quantity": "quantity",
        "product-form-minimum-stock": "minStock"
    };

    const fieldIds = Object.keys(fields);
    for (let i = 0; i < fieldIds.length; i++) {
        const fieldId = fieldIds[i];
        const propertyName = fields[fieldId];
        const input = document.getElementById(fieldId);
        const value = product[propertyName];

        if (value === undefined || value === null) {
            input.value = "";
        } else {
            input.value = value;
        }
    }

    document.getElementById("product-form-code").disabled = Boolean(editing);

    const categoryOptions = document.getElementById("product-category-options");
    categoryOptions.replaceChildren();
    const allCategories = categories();
    for (let i = 0; i < allCategories.length; i++) {
        categoryOptions.append(new Option(allCategories[i]));
    }

    const units = document.getElementById("product-form-unit");
    units.replaceChildren();
    for (let i = 0; i < UNITS.length; i++) {
        units.append(new Option(UNITS[i]));
    }
    units.value = product.unit;

    if (editing) {
        document.getElementById("product-dialog-title").textContent = "Edit product";
        document.getElementById("product-dialog-save").textContent = "Save changes";
        document.getElementById("product-quantity-hint").textContent = "Changing the quantity here is saved as an adjustment. For normal changes use Sale or Purchase.";
    } else {
        document.getElementById("product-dialog-title").textContent = "New product";
        document.getElementById("product-dialog-save").textContent = "Add product";
        document.getElementById("product-quantity-hint").textContent = "Code format: PR- and 3 digits, like PR-015.";
    }
}

// Validation 1 | A failed product, stock or invoice check -> show the message.
function showFormError(id, text) {
    const container = document.getElementById(id);
    if (!container) {
        return;
    }

    container.replaceChildren();
    if (text) {
        const message = document.createElement("div");
        message.className = "err";
        message.setAttribute("role", "alert");
        message.textContent = text;
        container.append(message);
    }
}

// Product save 2 | runForm -> validate -> record changes -> saveInventory -> renderApp.
function saveProduct() {
    const existingProduct = findProduct(appState.activeModal.code);
    const productCode = document.getElementById("product-form-code").value.trim().toUpperCase();
    const productName = document.getElementById("product-form-name").value.trim();
    const selectedUnit = document.getElementById("product-form-unit").value;
    if (!UNITS.includes(selectedUnit)) {
        showFormError("product-form-error", "Select a unit for this product.");
        return;
    }
    const category = document.getElementById("product-form-category").value.trim();
    const price = document.getElementById("product-form-price").valueAsNumber;
    const cost = document.getElementById("product-form-cost").valueAsNumber;
    const quantity = document.getElementById("product-form-quantity").valueAsNumber;
    const minimumStock = document.getElementById("product-form-minimum-stock").valueAsNumber;

    if (!PRODUCT_CODE.test(productCode)) {
        showFormError("product-form-error", "Code must look like PR-001: PR- followed by 3 digits.");
        return;
    }

    const duplicate = findProduct(productCode);
    if (!existingProduct && duplicate) {
        showFormError("product-form-error", productCode + " is already used by " + duplicate.name + ".");
        return;
    }

    if (!productName) {
        showFormError("product-form-error", "Enter a description.");
        return;
    }

    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(cost) || cost < 0) {
        showFormError("product-form-error", "Selling price and cost price must be 0 or more.");
        return;
    }

    const validQuantity = Number.isSafeInteger(quantity) && quantity >= 0;
    const validMinimum = Number.isSafeInteger(minimumStock) && minimumStock >= 0;
    if (!validQuantity || !validMinimum) {
        showFormError("product-form-error", "Quantity and minimum stock must be whole numbers, 0 or more.");
        return;
    }

    let product = existingProduct;
    let before = 0;
    if (existingProduct) {
        before = product.quantity;
    } else {
        product = { productId: productCode, type: "Inventory" };
    }

    product.name = productName;
    if (category) {
        product.category = category;
    } else {
        product.category = "General";
    }
    product.price = price;
    product.cost = cost;
    product.quantity = quantity;
    product.minStock = minimumStock;
    product.barcode = document.getElementById("product-form-barcode").value.trim();
    product.note = document.getElementById("product-form-note").value.trim();
    product.brand = document.getElementById("product-form-brand").value.trim();
    product.unit = selectedUnit;
    markProductUpdated(product);

    if (existingProduct) {
        if (quantity !== before) {
            logMovement(product, "ADJUST", quantity - before, before, quantity, "Edited in product form", "", "");
        }
        toast("Product updated");
    } else {
        inventoryData.products.push(product);
        if (quantity > 0) {
            logMovement(product, "IN", quantity, 0, quantity, "Opening stock", "", "");
        }
        toast("Product added");
    }

    appState.activeModal = null;
    saveInventory();
    renderApp();
}

// Editor 1 | Add or Edit -> select product -> renderApp -> renderOpenDialog.
function openProductEditor(productCode) {
    appState.activeModal = { code: productCode };
    appState.openDropdownId = null;
    renderApp();
    document.getElementById("product-form-name").focus();
}

// Delete 2 | Confirm deletion -> check role -> remove product -> saveInventory -> renderApp.
function deleteProduct(productCode) {
    if (isAdmin()) {
        const remainingProducts = [];
        for (let i = 0; i < inventoryData.products.length; i++) {
            if (inventoryData.products[i].productId !== productCode) {
                remainingProducts.push(inventoryData.products[i]);
            }
        }
        inventoryData.products = remainingProducts;
        saveInventory();
        toast("Product deleted");
    }
    appState.confirmDeleteId = null;
    renderApp();
}

// ============================================================
// 19. Stock movements | Record stock received and issued
// ============================================================

// Stock 1 | renderOpenDialog -> findProduct -> previewStock.
function renderStockDialog(productCode) {
    const product = findProduct(productCode);
    if (!product) {
        return;
    }

    const productSelect = document.getElementById("stock-product");
    const label = product.productId + " · " + product.name;
    productSelect.replaceChildren(new Option(label, product.productId));
    previewStock();
}

// Stock 2 | Calculate the proposed quantity for display or validation.
function previewStock() {
    const product = findProduct(document.getElementById("stock-product").value);
    const amount = document.getElementById("stock-quantity").valueAsNumber;
    const type = document.getElementById("stock-direction").value;

    let change = -amount;
    if (type === "IN") {
        change = amount;
    }
    const after = product.quantity + change;
    const valid = Number.isSafeInteger(amount) && amount > 0 && Number.isSafeInteger(after) && after >= 0;

    let afterText = "Invalid quantity";
    if (valid) {
        afterText = after;
    }
    document.getElementById("stock-balance-preview").textContent = "On hand: " + product.quantity + " · Minimum: " + product.minStock + " · After movement: " + afterText;

    return { product: product, type: type, change: change, after: after, valid: valid };
}

// Stock 2a | On a stock field edit, run previewStock again.
document.addEventListener("input", function (event) {
    if (event.target.closest(".stock-form")) {
        previewStock();
    }
});

// Stock 3 | runForm -> previewStock -> validate -> logMovement -> markProductUpdated -> saveInventory -> renderApp.
function saveStockMovement() {
    const preview = previewStock();
    const reason = document.getElementById("stock-reason").value.trim();

    if (!preview.valid) {
        showFormError("stock-error", "Enter a positive whole quantity. Stock cannot fall below zero.");
        return;
    }
    if (!reason) {
        showFormError("stock-error", "Enter a reason for this movement.");
        return;
    }

    logMovement(preview.product, preview.type, preview.change, preview.product.quantity, preview.after, reason, "", "");
    preview.product.quantity = preview.after;
    markProductUpdated(preview.product);
    saveInventory();
    appState.activeModal = null;
    renderApp();
    toast("Stock updated");
}

// Movement 1 | Product or invoice change -> nextId and getSignedInUser -> record movement before saving.
function logMovement(product, type, change, before, after, reason, ref, note, iso) {
    let movementDate = iso;
    if (!movementDate) {
        movementDate = new Date().toISOString();
    }

    const newRecord = {
        id: nextId(inventoryData.movements),
        date: movementDate,
        productId: product.productId,
        name: product.name,
        type: type,
        change: change,
        before: before,
        after: after,
        by: getSignedInUser().name,
        reason: reason,
        ref: ref || "",
        note: note || ""
    };
    inventoryData.movements.push(newRecord);
}
