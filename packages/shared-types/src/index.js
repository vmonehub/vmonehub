"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LedgerCode = exports.PRODUCTS = void 0;
exports.getProductById = getProductById;
exports.getActiveProducts = getActiveProducts;
exports.PRODUCTS = [
    {
        id: 'billx',
        name: 'VM BillX',
        description: 'GST-compliant billing and invoicing',
        subdomain: 'billx',
        icon: 'receipt',
        status: 'active',
    },
    {
        id: 'taskx',
        name: 'VM TaskX',
        description: 'Task and project management',
        subdomain: 'taskx',
        icon: 'check-square',
        status: 'beta',
    },
    {
        id: 'fleetx',
        name: 'VM FleetX',
        description: 'Fleet tracking and management',
        subdomain: 'fleetx',
        icon: 'truck',
        status: 'planned',
    },
    {
        id: 'crmx',
        name: 'VM CRMx',
        description: 'Customer relationship management',
        subdomain: 'crmx',
        icon: 'users',
        status: 'planned',
    },
    {
        id: 'hrx',
        name: 'VM HRx',
        description: 'HR and payroll management',
        subdomain: 'hrx',
        icon: 'briefcase',
        status: 'planned',
    },
    {
        id: 'ticketx',
        name: 'VM TicketX',
        description: 'Support ticketing system',
        subdomain: 'ticketx',
        icon: 'ticket',
        status: 'planned',
    },
    {
        id: 'healthx',
        name: 'VM HealthX',
        description: 'Healthcare management',
        subdomain: 'healthx',
        icon: 'heart',
        status: 'planned',
    },
    {
        id: 'propertyx',
        name: 'VM PropertyX',
        description: 'Property listing and management',
        subdomain: 'propertyx',
        icon: 'home',
        status: 'planned',
    },
];
function getProductById(id) {
    return exports.PRODUCTS.find((p) => p.id === id);
}
function getActiveProducts() {
    return exports.PRODUCTS.filter((p) => p.status === 'active' || p.status === 'beta');
}
var LedgerCode;
(function (LedgerCode) {
    LedgerCode["CASH_IN_HAND"] = "1000";
    LedgerCode["BANK_ACCOUNT"] = "1010";
    LedgerCode["ACCOUNTS_RECEIVABLE"] = "1100";
    LedgerCode["INPUT_CGST"] = "1151";
    LedgerCode["INPUT_SGST"] = "1152";
    LedgerCode["INPUT_IGST"] = "1153";
    LedgerCode["ACCOUNTS_PAYABLE"] = "2000";
    LedgerCode["OUTPUT_CGST"] = "2101";
    LedgerCode["OUTPUT_SGST"] = "2102";
    LedgerCode["OUTPUT_IGST"] = "2103";
    LedgerCode["OWNER_EQUITY"] = "3000";
    LedgerCode["SALES"] = "4000";
    LedgerCode["SALES_RETURNS"] = "4010";
    LedgerCode["PURCHASES"] = "5000";
    LedgerCode["PURCHASE_RETURNS"] = "5010";
    LedgerCode["OFFICE_EXPENSES"] = "5100";
})(LedgerCode || (exports.LedgerCode = LedgerCode = {}));
//# sourceMappingURL=index.js.map