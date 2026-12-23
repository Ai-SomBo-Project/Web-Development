// ============================================================
// 20. Reports | Show inventory reports and movement history
// ============================================================

// Reports 1 | renderApp -> summary -> categories -> low stock -> best sellers -> filters -> history.
function renderReports() {
    // See utils.js for stock totals, lowStock and renderMovementTable.
    const products = inventoryData.products;
    const inventoryValue = totalValue(products);
    const unitCount = totalUnits(products);
    mountTemplate("report-template");

    renderSummaryCards("report-stats", [
        { icon: "box", label: "Units in stock", value: unitCount },
        { icon: "coin", color: "good", label: "Inventory value", value: formatMoney(inventoryValue) }
    ]);

    renderCategoryReport(inventoryValue);
    renderLowStockReport(products);
    renderBestSellers();
    setupReportFilters();

    document.getElementById("report-movement-history-sort").addEventListener("change", renderReportMovementHistory);
    document.getElementById("report-movement-history-type").addEventListener("change", renderReportMovementHistory);
    document.getElementById("report-movement-history-user").addEventListener("change", renderReportMovementHistory);
    renderReportMovementHistory();

    document.getElementById("report-product-count").textContent = products.length;
    document.getElementById("report-unit-count").textContent = unitCount;
    document.getElementById("report-stock-value").textContent = formatMoney(inventoryValue);
}

// Reports 2 | categoryTotals -> build category rows -> showTableRows.
function renderCategoryReport(inventoryValue) {
    const totals = categoryTotals();
    const rows = [];

    for (let i = 0; i < totals.length; i++) {
        const category = totals[i];
        const row = document.createElement("tr");
        let share = 0;
        if (inventoryValue > 0) {
            share = Math.round(category.value / inventoryValue * 100);
        }

        addTableCell(row, category.name);
        addTableCell(row, category.items, "num");
        addTableCell(row, category.units, "num");
        addTableCell(row, formatMoney(category.value), "num");
        addTableCell(row, share + "%", "num");
        rows.push(row);
    }

    showTableRows(document.getElementById("report-categories"), rows, 5, "No products yet.");
}

// Reports 3 | lowStock -> build stock rows -> showTableRows.
function renderLowStockReport(products) {
    const sorted = lowStock(products);
    // Reports 3a | Compare two products in the low-stock report.
    sorted.sort(function (first, second) {
        return (first.quantity - first.minStock) - (second.quantity - second.minStock);
    });

    const rows = [];
    for (let i = 0; i < sorted.length; i++) {
        const product = sorted[i];
        const row = document.createElement("tr");
        addTableCell(row, product.productId, "code");
        addTableCell(row, product.name);
        addTableCell(row, product.category);
        addTableCell(row, product.quantity, "num");
        addTableCell(row, product.minStock, "num");
        addTableCell(row, product.minStock - product.quantity, "num");

        const statusCell = addTableCell(row);
        statusCell.append(createStockBadge(getStockStatus(product)));
        rows.push(row);
    }

    showTableRows(document.getElementById("report-low-stock"), rows, 7, "No products are at or below minimum stock.");
}

// Reports 4 | Calculate sales by product -> sort -> showTableRows.
function renderBestSellers() {
    const salesByProduct = {};

    for (let i = 0; i < inventoryData.sales.length; i++) {
        const invoice = inventoryData.sales[i];
        for (let j = 0; j < invoice.lines.length; j++) {
            const line = invoice.lines[j];
            if (!salesByProduct[line.name]) {
                salesByProduct[line.name] = {
                    name: line.name,
                    quantity: 0,
                    total: 0
                };
            }
            salesByProduct[line.name].quantity = salesByProduct[line.name].quantity + line.qty;
            salesByProduct[line.name].total = salesByProduct[line.name].total + line.amount;
        }
    }

    const sortedProducts = [];
    for (const key in salesByProduct) {
        sortedProducts.push(salesByProduct[key]);
    }

    // Reports 4a | Compare two products for the best-seller list.
    sortedProducts.sort(function (firstProduct, secondProduct) {
        return secondProduct.total - firstProduct.total;
    });

    const bestSellers = sortedProducts.slice(0, 5);
    const rows = [];
    for (let i = 0; i < bestSellers.length; i++) {
        const product = bestSellers[i];
        const row = document.createElement("tr");
        addTableCell(row, product.name);
        addTableCell(row, product.quantity, "num");
        addTableCell(row, formatMoney(product.total), "num");
        rows.push(row);
    }

    showTableRows(document.getElementById("report-best-sellers"), rows, 3, "No sales yet.");
}

// Reports 5 | Set date filters and register changes for renderReportMovementHistory.
function setupReportFilters() {
    const fromInput = document.getElementById("report-movement-from");
    const toInput = document.getElementById("report-movement-to");

    const today = dayStr(new Date());
    fromInput.value = today;
    toInput.value = today;

    for (let i = 0; i < inventoryData.movements.length; i++) {
        const movement = inventoryData.movements[i];
        const date = dayStr(new Date(movement.date));
        if (date < fromInput.value) {
            fromInput.value = date;
        }
        if (date > toInput.value) {
            toInput.value = date;
        }
    }

    fromInput.addEventListener("change", renderReportMovementHistory);
    toInput.addEventListener("change", renderReportMovementHistory);
}

// Reports 6 | Initial render or filter change -> check dates -> filter and sort -> renderMovementTable.
function renderReportMovementHistory() {
    const sortOrder = document.getElementById("report-movement-history-sort").value;
    const selectedType = document.getElementById("report-movement-history-type").value;
    const selectedAccount = document.getElementById("report-movement-history-user").value;
    const fromDate = document.getElementById("report-movement-from").value;
    const toDate = document.getElementById("report-movement-to").value;

    if (fromDate && toDate && fromDate > toDate) {
        renderMovementTable("stock-history", [], "From must be on or before To.");
        return;
    }

    const matchingMovements = [];
    for (let i = 0; i < inventoryData.movements.length; i++) {
        const movement = inventoryData.movements[i];
        const matchesType = (selectedType === "" || movement.type === selectedType);

        let matchesAccount = false;
        if (selectedAccount === "" || movement.by === USERS[selectedAccount].name) {
            matchesAccount = true;
        }

        const movementDate = dayStr(new Date(movement.date));
        const afterStart = (fromDate === "" || movementDate >= fromDate);
        const beforeEnd = (toDate === "" || movementDate <= toDate);

        if (matchesType && matchesAccount && afterStart && beforeEnd) {
            matchingMovements.push(movement);
        }
    }

    const movements = byNewest(matchingMovements);
    if (sortOrder === "oldest") {
        movements.reverse();
    } else if (sortOrder === "product") {
        // Reports 6a | Compare movement dates for the selected order.
        movements.sort(function (firstMovement, secondMovement) {
            const firstName = firstMovement.name || firstMovement.productId;
            const secondName = secondMovement.name || secondMovement.productId;
            return firstName.localeCompare(secondName);
        });
    }

    renderMovementTable("stock-history", movements, "No stock movements match these filters.");
}
