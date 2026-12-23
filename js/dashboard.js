// ============================================================
// 06. Dashboard | Display stock totals, alerts and category values
// ============================================================

// Draw the Dashboard page: summary cards, low-stock alerts, category values and recent movements.
// Dashboard 1 | renderApp -> calculate totals -> cards -> alerts -> category values -> recent movements.
function renderDashboard() {
    const products = inventoryData.products;
    const lowStockProducts = lowStock(products);
    const inventoryValue = totalValue(products);

    mountTemplate("dashboard-template");
    renderDashboardCards(products, lowStockProducts, inventoryValue);
    renderLowStockAlerts(lowStockProducts);
    renderCategoryValues(categoryTotals(), inventoryValue);

    const recentMovements = byNewest(inventoryData.movements).slice(0, 8);
    renderMovementTable("recent-movements", recentMovements);
}

// Build the four stock summary cards.
// Dashboard 2 | Count empty stock with outOfStock -> renderSummaryCards.
function renderDashboardCards(products, lowStockProducts, inventoryValue) {
    const cards = [
        { icon: "box", color: "", label: "Total products", value: products.length },
        { icon: "coin", color: "good", label: "Inventory value", value: formatMoney(inventoryValue) },
        { icon: "alert", color: "warn", label: "Low stock items", value: lowStockProducts.length },
        { icon: "x", color: "bad", label: "Out of stock", value: outOfStock(products).length }
    ];
    renderSummaryCards("inventory-summary", cards);
}

// Select products with no stock left for the summary cards.
// Dashboard 2a | Return empty-stock products to renderDashboardCards.
function outOfStock(products) {
    const result = [];
    for (let i = 0; i < products.length; i++) {
        const product = products[i];
        if (product.quantity === 0) {
            result.push(product);
        }
    }
    return result;
}

// Show up to six alerts, starting with the lowest quantity.
// Dashboard 3 | Select low-stock rows -> sort -> display alerts.
function renderLowStockAlerts(lowStockProducts) {
    const alertList = document.getElementById("low-stock-list");

    const sortedProducts = lowStockProducts.slice();
    // Dashboard 3a | Compare two products while sorting the alerts.
    sortedProducts.sort(function (firstProduct, secondProduct) {
        return firstProduct.quantity - secondProduct.quantity;
    });
    const alerts = sortedProducts.slice(0, 6);

    if (alerts.length === 0) {
        const emptyMessage = document.createElement("li");
        emptyMessage.className = "muted";
        emptyMessage.textContent = "Every product is above its minimum stock.";
        alertList.replaceChildren(emptyMessage);
        return;
    }

    const alertRows = [];
    for (let i = 0; i < alerts.length; i++) {
        const product = alerts[i];
        const item = document.createElement("li");

        const info = document.createElement("div");
        const name = document.createElement("p");
        name.textContent = product.name;

        const details = document.createElement("p");
        details.className = "alert-details";
        details.textContent = product.productId + " · " + product.quantity + " left, minimum " + product.minStock;
        info.append(name, details);

        const status = getStockStatus(product);
        const badge = document.createElement("span");
        badge.className = "pill " + status.cls;
        badge.textContent = status.label;

        const purchaseButton = document.createElement("button");
        purchaseButton.type = "button";
        purchaseButton.className = "btn btn-sm";
        purchaseButton.textContent = "Purchase";
        purchaseButton.dataset.act = "goto";
        purchaseButton.dataset.view = "purchase";
        purchaseButton.dataset.code = product.productId;

        const actions = document.createElement("span");
        actions.className = "acts";
        actions.append(badge, purchaseButton);

        item.append(info, actions);
        alertRows.push(item);
    }

    replaceElementChildren(alertList, alertRows);
}

// Draw each category's share of the total inventory value.
// Dashboard 4 | Display categoryTotals, then return for byNewest and renderMovementTable.
function renderCategoryValues(categories, inventoryValue) {
    const categoryList = document.getElementById("category-value-list");
    document.getElementById("category-total").textContent = formatMoney(inventoryValue);

    if (categories.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "muted";
        emptyMessage.textContent = "Add products to see their value.";
        categoryList.replaceChildren(emptyMessage);
        return;
    }

    const categoryRows = [];
    for (let i = 0; i < categories.length; i++) {
        const category = categories[i];
        const row = document.createElement("div");
        row.className = "valrow";

        const heading = document.createElement("div");
        heading.className = "top2";

        const label = document.createElement("span");
        label.textContent = category.name + " ";
        const count = document.createElement("span");
        count.className = "muted small";
        count.textContent = "(" + category.items + ")";
        count.title = category.items + (category.items === 1 ? " product" : " products");
        label.append(count);

        const value = document.createElement("b");
        value.textContent = formatMoney(category.value);
        heading.append(label, value);

        let percent = 0;
        if (inventoryValue > 0) {
            percent = Math.round(category.value / inventoryValue * 100);
        }

        const track = document.createElement("div");
        track.className = "bar";
        const fill = document.createElement("i");
        fill.style.width = percent + "%";
        track.append(fill);

        row.append(heading, track);
        categoryRows.push(row);
    }

    replaceElementChildren(categoryList, categoryRows);
}
