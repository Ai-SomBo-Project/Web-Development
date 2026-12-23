// ============================================================
// 07. Shared UI | Build reusable buttons, tables and pagination
// ============================================================

// Show a temporary notification.
// Toast 1 | Show a message and schedule its removal.
function toast(msg) {
    const toastElement = document.getElementById("toast");
    toastElement.textContent = msg;
    toastElement.hidden = false;
    clearTimeout(toast.timer);
    // Toast 2 | Timer fires -> hide the message.
    toast.timer = setTimeout(function () {
        toastElement.hidden = true;
    }, 2600);
}

// Create a button with the action and data used by the click handler.
// Button 1 | Build a button with data-act for handleAppClick.
function createUiButton(label, action, className, data) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.className = className || "";
    button.dataset.act = action;

    if (data) {
        Object.assign(button.dataset, data);
    }
    return button;
}

// Insert a named icon into an element.
// Icon 1 | Ask svg for markup and insert it into the element.
function putIcon(element, iconName) {
    element.innerHTML = svg(iconName);
}

// Return the SVG markup for a named icon.
// Icon 2 | Look up ICONS and return markup to putIcon.
function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
}

// Replace the contents of a container with the supplied elements.
// DOM 1 | After building a list, replace the old child elements.
function replaceElementChildren(container, elements) {
    container.replaceChildren();
    for (let i = 0; i < elements.length; i++) {
        container.append(elements[i]);
    }
}

// Copy an HTML template into the main workspace.
// Page 1 | Page renderer -> copy the template before filling its fields.
function mountTemplate(id) {
    const templateContent = document.getElementById(id).content.cloneNode(true);
    document.getElementById("workspace-page").replaceChildren(templateContent);
}

// Fill a container with copies of the summary card template.
// Cards 1 | Dashboard or report -> add icons -> replaceElementChildren.
function renderSummaryCards(containerId, cards) {
    const cardTemplate = document.getElementById("dashboard-stat-template");
    const cardElements = [];

    for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const element = cardTemplate.content.firstElementChild.cloneNode(true);
        const icon = element.querySelector("[data-stat-icon]");

        if (card.color) {
            icon.classList.add(card.color);
        }

        putIcon(icon, card.icon);
        element.querySelector("[data-stat-label]").textContent = card.label;
        element.querySelector("[data-stat-value]").textContent = card.value;
        cardElements.push(element);
    }

    replaceElementChildren(document.getElementById(containerId), cardElements);
}

// Append a cell to a row and return it for further formatting.
// Cell 1 | Append a cell and return it to the row builder.
function addTableCell(row, text, className) {
    const cell = row.insertCell();
    cell.className = className || "";
    if (text !== undefined && text !== null) {
        cell.textContent = text;
    } else {
        cell.textContent = "";
    }
    return cell;
}

// Display a main value and an optional second line in a table cell.
// Detail 1 | Call addTableCell before inserting the title and subtitle.
function addDetailCell(row, title, subtitle, className) {
    const cell = addTableCell(row, "", className);
    const label = document.createElement("span");
    label.className = "c1";
    label.textContent = title;
    cell.append(label);
    if (subtitle === "" || subtitle == null) return cell;

    const detail = document.createElement("span");
    detail.className = "tag";
    detail.textContent = subtitle;

    cell.append(document.createElement("br"), detail);
    return cell;
}

// Display the supplied rows or an empty-state message.
// Table 1 | Use the prepared rows or build an empty message before display.
function showTableRows(tableBody, rows, columnCount, emptyMessage) {
    replaceElementChildren(tableBody, rows);
    if (rows.length === 0) {
        const emptyRow = tableBody.insertRow();
        const cell = addTableCell(emptyRow, emptyMessage, "empty");
        cell.colSpan = columnCount;
    }
}

// Create a badge using the stock status label and color.
// Badge 1 | Convert a status into a badge for the row.
function createStockBadge(status) {
    const badge = document.createElement("span");
    badge.className = "pill " + status.cls;
    badge.textContent = status.label;
    return badge;
}

// Build a record's action menu.
// Actions 1 | Build the menu with createUiButton and putIcon.
function createActionsMenu(recordId, actions) {
    const menu = document.createElement("div");
    menu.className = "dd";

    const isOpen = (appState.openDropdownId === String(recordId));
    let btnClass = "dd-btn";
    if (isOpen) {
        btnClass = "dd-btn open";
    }

    const trigger = createUiButton("", "menu", btnClass, { code: recordId });
    trigger.setAttribute("aria-label", "Actions");
    putIcon(trigger, "caret");
    menu.append(trigger);

    if (isOpen) {
        const items = document.createElement("div");
        items.className = "dd-menu";
        replaceElementChildren(items, actions);
        menu.append(items);
    }

    return menu;
}

// Build a confirmation control for a row action.
// Confirm 1 | Build the confirmation buttons. handleAppClick receives the next click.
function confirmRowAction(message, action, recordId) {
    const label = document.createElement("span");
    label.className = "muted small";
    label.textContent = message;
    const yes = createUiButton("Yes", action, "btn btn-sm btn-danger", { code: recordId });
    const no = createUiButton("No", "del-no", "btn btn-sm");
    return [label, " ", yes, " ", no];
}

// Build the page controls for a list.
// Pagination 1 | After rows are displayed, build controls for the page count.
function renderPagination(pageKey, containerId, total, pageCount) {
    const container = document.getElementById(containerId);
    const state = appState.tablePagination[pageKey];
    const currentPage = state.page;

    let label = "Invoices";
    if (pageKey === "product") {
        label = "Products";
    }
    container.replaceChildren();

    if (!state.showAll) {
        const pager = document.createElement("div");
        pager.className = "pager";

        // Pagination 1a | Build a single page button inside renderPagination.
        function addPageButton(text, page, description, disabled) {
            let activeClass = "";
            if (page === currentPage && !description) {
                activeClass = "on";
            }
            const button = createUiButton(text, "page", activeClass, { p: page });
            if (description) {
                button.setAttribute("aria-label", description);
            }
            button.disabled = Boolean(disabled);
            pager.append(button);
        }

        const lastNumber = Math.min(pageCount, Math.max(1, currentPage - 2) + 4);
        const firstNumber = Math.max(1, lastNumber - 4);

        addPageButton("|◀", 1, "First page", currentPage === 1);
        addPageButton("◀", currentPage - 1, "Previous page", currentPage === 1);
        for (let page = firstNumber; page <= lastNumber; page++) {
            addPageButton(page, page, "", false);
        }
        addPageButton("▶", currentPage + 1, "Next page", currentPage === pageCount);
        addPageButton("▶|", pageCount, "Last page", currentPage === pageCount);

        const limit = document.createElement("select");
        limit.id = "per-page";
        limit.setAttribute("aria-label", "Rows per page");
        const sizes = [10, 25, 50];
        for (let i = 0; i < sizes.length; i++) {
            const size = sizes[i];
            limit.append(new Option(size, size, false, size === state.perPage));
        }

        const limitWrapper = document.createElement("span");
        limitWrapper.append(limit);

        const caption = document.createElement("span");
        caption.className = "muted";
        caption.textContent = label + " per page";

        container.append(pager, limitWrapper, caption);
    }

    let first = 0;
    let last = 0;
    if (total > 0) {
        if (state.showAll) {
            first = 1;
            last = total;
        } else {
            first = (currentPage - 1) * state.perPage + 1;
            last = Math.min(total, currentPage * state.perPage);
        }
    }

    const summary = document.createElement("span");
    summary.textContent = first + " - " + last + " of " + total + " " + label.toLowerCase();

    const refresh = createUiButton("", "refresh", "icon-btn");
    refresh.setAttribute("aria-label", "Refresh");
    putIcon(refresh, "refresh");

    const right = document.createElement("div");
    right.className = "right";
    right.append(summary, refresh);
    container.append(right);
}

// Sort a copy by date for recent movements and invoices.
// Sort 1 | Copy records -> sort by date -> return the copy.
function byNewest(list) {
    const copiedList = list.slice();
    // Sort 1a | Compare two records, newest first.
    copiedList.sort(function (firstRecord, secondRecord) {
        if (firstRecord.date < secondRecord.date) {
            return 1;
        }
        if (firstRecord.date > secondRecord.date) {
            return -1;
        }
        return secondRecord.id - firstRecord.id;
    });
    return copiedList;
}

// Build the movement table shared by the dashboard and reports.
// Movement table 1 | Dashboard or history -> formatMovementDate per row -> showTableRows.
function renderMovementTable(containerId, movements, emptyMessage) {
    if (!emptyMessage) {
        emptyMessage = "No stock movements yet.";
    }

    const table = document.getElementById("movement-table-template").content.cloneNode(true);
    const rows = [];

    for (let i = 0; i < movements.length; i++) {
        const movement = movements[i];
        const row = document.createElement("tr");
        const stockStatus = TYPE_LABEL[movement.type] || ["Other", "info"];
        const label = stockStatus[0];
        const color = stockStatus[1];

        const date = addTableCell(row, formatMovementDate(movement.date), "muted small");
        date.style.whiteSpace = "nowrap";

        const product = addTableCell(row, movement.name);
        const code = document.createElement("span");
        code.className = "muted small";
        code.textContent = movement.productId;
        product.append(document.createElement("br"), code);

        const badgeCell = addTableCell(row);
        badgeCell.append(createStockBadge({ label: label, cls: color }));

        let changeText = "−" + Math.abs(movement.change);
        let changeClass = "num minus";
        if (movement.change > 0) {
            changeText = "+" + Math.abs(movement.change);
            changeClass = "num plus";
        }
        addTableCell(row, changeText, changeClass);

        addTableCell(row, movement.before + " → " + movement.after, "num");
        addTableCell(row, movement.by);

        const reason = addTableCell(row, movement.reason);
        if (movement.note) {
            const note = document.createElement("span");
            note.className = "muted small";
            note.textContent = movement.note;
            reason.append(document.createElement("br"), note);
        }

        rows.push(row);
    }

    showTableRows(table.querySelector("tbody"), rows, 7, emptyMessage);
    document.getElementById(containerId).replaceChildren(table);
}

// Movement table 1a | Return a readable date to renderMovementTable.
function formatMovementDate(iso) {
    const date = new Date(iso);
    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    });
}

// ============================================================
// 15. Helpers | Format dates, prices and identifiers
// ============================================================

// Money 1 | Return formatted text for a price or total.
function formatMoney(n) {
    const currency = inventoryData.settings.currency;
    let decimals = 2;
    if (currency === "៛") {
        decimals = 0;
    }
    const formattedNumber = Number(n).toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
    return currency + formattedNumber;
}

// Short date 1 | Return a display date for product and invoice rows.
function shortDate(iso) {
    const date = new Date(iso);
    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

// Date 2 | Return a padded number to dayStr or isoFor.
function pad(n) {
    if (n < 10) {
        return "0" + n;
    } else {
        return "" + n;
    }
}

// Date 1 | Build a calendar date with pad for filters or drafts.
function dayStr(d) {
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    return year + "-" + month + "-" + day;
}

// Invoice date 1 | Use pad to prepare the timestamp for saveInvoice.
function isoFor(dateVal) {
    const now = new Date();
    const hours = pad(now.getHours());
    const minutes = pad(now.getMinutes());
    const dateTimeString = dateVal + "T" + hours + ":" + minutes + ":00";
    return new Date(dateTimeString).toISOString();
}

// Rounding 1 | Return a rounded value to lineAmount or calcInvoice.
function roundMoney(number) {
    return Math.round(number * 100) / 100;
}

// Lookup 1 | Search inventoryData by code and return the matching product if found.
function findProduct(code) {
    for (let i = 0; i < inventoryData.products.length; i++) {
        const product = inventoryData.products[i];
        if (product.productId === code) {
            return product;
        }
    }
    return null;
}

// ID 1 | Return the next record ID to logMovement or saveInvoice.
function nextId(list) {
    let max = 0;
    for (let i = 0; i < list.length; i++) {
        if (list[i].id > max) {
            max = list[i].id;
        }
    }
    return max + 1;
}

// Reference 1 | Return an invoice reference to newInvoice or saveInvoice.
function nextRef(prefix, list) {
    let max = 0;
    for (let i = 0; i < list.length; i++) {
        const ref = list[i].ref || "";
        const match = /(\d+)$/.exec(ref);
        if (match) {
            const num = parseInt(match[1], 10);
            if (num > max) {
                max = num;
            }
        }
    }
    const nextNumber = max + 1;
    const padded = ("00000" + nextNumber).slice(-6);
    return prefix + padded;
}

// ============================================================
// 16. Stock totals | Calculate stock levels and category totals
// ============================================================

// Status 1 | Classify quantity before the row displays a badge or alert.
function getStockStatus(product) {
    if (product.quantity === 0) {
        return { key: "out", cls: "bad", label: "Out of stock" };
    }
    if (product.quantity <= product.minStock) {
        return { key: "low", cls: "warn", label: "Low stock" };
    }
    return { key: "ok", cls: "good", label: "In stock" };
}

// Units 1 | Return total units to renderReports.
function totalUnits(products) {
    let sum = 0;
    for (let i = 0; i < products.length; i++) {
        sum = sum + products[i].quantity;
    }
    return sum;
}

// Collect low-stock products for the sidebar, dashboard and reports.
// Low stock 1 | Return matching products to the dashboard, shell or report.
function lowStock(products) {
    const result = [];
    for (let i = 0; i < products.length; i++) {
        const product = products[i];
        if (product.quantity <= product.minStock) {
            result.push(product);
        }
    }
    return result;
}

// Calculate the inventory value for the dashboard and reports.
// Value 1 | Return inventory value to the dashboard or report.
function totalValue(products) {
    let total = 0;
    for (let i = 0; i < products.length; i++) {
        const product = products[i];
        total = total + (product.price * product.quantity);
    }
    return total;
}

// Group products by category for the value bars and report.
// Categories 1 | Group stock values -> sort -> return the groups for display.
function categoryTotals() {
    const map = {};
    for (let i = 0; i < inventoryData.products.length; i++) {
        const product = inventoryData.products[i];
        let categoryName = product.category;
        if (!categoryName) {
            categoryName = "General";
        }

        if (!map[categoryName]) {
            map[categoryName] = {
                name: categoryName,
                items: 0,
                units: 0,
                value: 0
            };
        }

        map[categoryName].items = map[categoryName].items + 1;
        map[categoryName].units = map[categoryName].units + product.quantity;
        map[categoryName].value = map[categoryName].value + (product.price * product.quantity);
    }

    const list = [];
    for (const key in map) {
        list.push(map[key]);
    }

    // Categories 1a | Compare two groups before categoryTotals returns.
    list.sort(function (a, b) {
        return b.value - a.value;
    });
    return list;
}
