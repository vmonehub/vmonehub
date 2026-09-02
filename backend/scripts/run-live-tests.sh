#!/usr/bin/env bash
# VM BillX — Full Live API Test Runner
# Tests every major module against port 4000

BASE="http://localhost:4000"
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6InNoYWZlZXFAZ21haWwuY29tIiwic3ViIjoiYTJjMzU3YjAtNGJiZS00YjdiLWE2M2EtOGIyN2ZlNjBmMjBjIiwiaWQiOiJhMmMzNTdiMC00YmJlLTRiN2ItYTYzYS04YjI3ZmU2MGYyMGMiLCJyb2xlIjoiVEVOQU5UX0FETUlOIiwidGVuYW50SWQiOiI2MDQwNzcwNS1kMmU0LTQ3MjEtOGNmZS03ZjAzZWMzZjNjZGIiLCJicmFuY2hJZCI6ImY2NDdlYmFmLTI5M2EtNGUzZS04ZWM5LTcxOWJkN2JmMzMwYSIsInRlbmFudElkcyI6WyI2MDQwNzcwNS1kMmU0LTQ3MjEtOGNmZS03ZjAzZWMzZjNjZGIiXSwidGVuYW50Um9sZXNCeUlkIjp7IjYwNDA3NzA1LWQyZTQtNDcyMS04Y2ZlLTdmMDNlYzNmM2NkYiI6IlRFTkFOVF9BRE1JTiJ9LCJhcHBBY2Nlc3MiOlsidm1iaWxseCIsInZtdGFza3giLCJtb2JpbGUiXSwicHJvZHVjdHMiOlsidm1iaWxseCIsInZtdGFza3giXSwiZ2xvYmFsQXV0aCI6dHJ1ZSwiaWF0IjoxNzg4MTcxNTA0LCJleHAiOjE3ODg3NzYzMDR9.NxVb7T9yHzBut4rbsE4llXCHNefNpc4dYr5jNDAUlSk"
TENANT="60407705-d2e4-4721-8cfe-7f03ec3f3cdb"
BRANCH="f647ebaf-293a-4e3e-8ec9-719bd7bf330a"

PASS=0; FAIL=0; WARNS=()

H="Authorization: Bearer $TOKEN"
CT="Content-Type: application/json"

check() {
  local MSG=$1
  local EXPECT=$2
  local GOT=$3
  local body=$4
  if [ "$GOT" = "$EXPECT" ] || { [ "$EXPECT" = "200" ] && [ "$GOT" = "201" ]; }; then
    echo "  ✅ PASS $MSG"
    ((PASS++))
  else
    echo "  ❌ FAIL [got:$GOT expected:$EXPECT] $MSG"
    echo "     Body: $(echo $body | head -c 200)"
    ((FAIL++))
    WARNS+=("$MSG")
  fi
}

get_field() { echo "$1" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d$2)" 2>/dev/null; }

echo "════════════════════════════════════════════════════════"
echo "  VM BillX Live Test — $(date '+%Y-%m-%d %H:%M:%S')"
echo "  Target: $BASE  Tenant: reliance trading corporation"
echo "════════════════════════════════════════════════════════"

# ──────────────────────────────────────────────────────────
echo ""
echo "🔒 MODULE 1: AUTH"

# 1a. Login valid
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/auth/login" -H "$CT" -d '{"email":"shafeeq@gmail.com","password":"shafeeq123"}')
check "Login with valid credentials" "200" "$R"

# 1b. Login wrong password
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/auth/login" -H "$CT" -d '{"email":"shafeeq@gmail.com","password":"WRONGPASS"}')
check "Login with wrong password → 401" "401" "$R"

# 1c. Login missing email
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/auth/login" -H "$CT" -d '{"password":"shafeeq123"}')
check "Login missing email → 401" "401" "$R"

# 1d. Register weak password
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/auth/register" -H "$CT" \
  -d '{"email":"weakpw_test@test.com","password":"abc","role":"TENANT_USER"}')
check "Register weak password → 400" "400" "$R"

# 1e. Forgot password (non-existent) — must NOT reveal if email exists
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/auth/forgot-password" -H "$CT" -d '{"email":"ghost@ghost.com"}')
B=$(cat /tmp/r.json)
check "Forgot-password non-existent email → 200 (no enumeration)" "200" "$R"

# 1f. Session without token → 401
R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/auth/session")
check "GET /auth/session without token → 401" "401" "$R"

# ──────────────────────────────────────────────────────────
echo ""
echo "👥 MODULE 2: CUSTOMERS"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/customers" -H "$H")
B=$(cat /tmp/r.json)
check "GET /customers → 200" "200" "$R"
COUNT=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('data',d) if isinstance(d,dict) else d))" 2>/dev/null)
echo "     → $COUNT customers found"

# Create customer
R=$(curl -s -o /tmp/cust.json -w "%{http_code}" -X POST "$BASE/customers" -H "$H" -H "$CT" \
  -d '{"name":"Test Customer Live","phone":"9876543210","email":"testcust@test.com","address":"123 Test Street"}')
B=$(cat /tmp/cust.json)
check "POST /customers → 201 or 200" "200" "$R" || check "POST /customers → 201" "201" "$R" "$B"
CUST_ID=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('id',''))" 2>/dev/null)
echo "     → Customer ID: $CUST_ID"

# Create duplicate customer (same phone) — should handle gracefully
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/customers" -H "$H" -H "$CT" \
  -d '{"name":"Test Customer Live","phone":"9876543210","email":"testcust@test.com"}')
B=$(cat /tmp/r.json)
echo "  ⚡ Duplicate customer: HTTP $R — $(echo $B | head -c 150)"

# Get single customer
if [[ -n "$CUST_ID" ]]; then
  R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/customers/$CUST_ID" -H "$H")
  check "GET /customers/:id → 200" "200" "$R"
fi

# ──────────────────────────────────────────────────────────
echo ""
echo "📦 MODULE 3: ITEMS / INVENTORY"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/items" -H "$H")
check "GET /items → 200" "200" "$R"
B=$(cat /tmp/r.json)
ITEM_COUNT=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); items=d.get('data',d) if isinstance(d,dict) else d; print(len(items))" 2>/dev/null)
echo "     → $ITEM_COUNT items found"

# Create item
R=$(curl -s -o /tmp/item.json -w "%{http_code}" -X POST "$BASE/items" -H "$H" -H "$CT" \
  -d '{"name":"Test Product Live","hsnCode":"1001","unit":"PCS","sellingPrice":500,"purchasePrice":300,"stock":100,"taxRate":18}')
B=$(cat /tmp/item.json)
check "POST /items → 200/201" "200" "$R" || check "POST /items → 201" "201" "$R" "$B"
ITEM_ID=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('id',''))" 2>/dev/null)
echo "     → Item ID: $ITEM_ID"

# Negative stock: create item with negative stock
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/items" -H "$H" -H "$CT" \
  -d '{"name":"Neg Stock Test","unit":"PCS","sellingPrice":100,"stock":-50}')
B=$(cat /tmp/r.json)
echo "  ⚡ Item with negative stock: HTTP $R — $(echo $B | head -c 150)"

# ──────────────────────────────────────────────────────────
echo ""
echo "🧾 MODULE 4: INVOICES"

# 4a. List invoices
R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/invoices" -H "$H")
check "GET /invoices → 200" "200" "$R"
B=$(cat /tmp/r.json)
INV_COUNT=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); items=d.get('data',d) if isinstance(d,dict) else d; print(len(items) if isinstance(items,list) else '?')" 2>/dev/null)
echo "     → $INV_COUNT invoices found"

# 4b. Create invoice with customer + item
INV_PAYLOAD=$(cat <<EOF
{
  "documentType": "INV",
  "customerId": "$CUST_ID",
  "branchId": "$BRANCH",
  "paymentMode": "Cash",
  "amountPaid": 590,
  "items": [
    {
      "itemId": "$ITEM_ID",
      "name": "Test Product Live",
      "quantity": 1,
      "price": 500,
      "taxRate": 18,
      "hsnCode": "1001",
      "unit": "PCS"
    }
  ]
}
EOF
)
R=$(curl -s -o /tmp/inv.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" -d "$INV_PAYLOAD")
B=$(cat /tmp/inv.json)
check "POST /invoices (with customer + item) → 200/201" "200" "$R" || check "POST /invoices → 201" "201" "$R" "$B"
INV_ID=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('id',''))" 2>/dev/null)
INV_NUM=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('number',''))" 2>/dev/null)
echo "     → Invoice ID: $INV_ID, Number: $INV_NUM"

# 4c. Concurrent invoice creation (race condition test)
echo "  🔄 Concurrent invoice number race test..."
R1=$(curl -s -o /tmp/inv_c1.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" -d "$INV_PAYLOAD" &)
R2=$(curl -s -o /tmp/inv_c2.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" -d "$INV_PAYLOAD" &)
wait
N1=$(python3 -c "import json; d=json.load(open('/tmp/inv_c1.json')); print(d.get('number',''))" 2>/dev/null)
N2=$(python3 -c "import json; d=json.load(open('/tmp/inv_c2.json')); print(d.get('number',''))" 2>/dev/null)
if [[ -n "$N1" && -n "$N2" && "$N1" != "$N2" ]]; then
  echo "  ✅ PASS [concurrent] Invoice numbers unique: $N1 vs $N2"
  ((PASS++))
elif [[ -z "$N1" || -z "$N2" ]]; then
  echo "  ⚠️  WARN  One concurrent request failed: N1='$N1' N2='$N2'"
  WARNS+=("Concurrent invoice - one request failed")
else
  echo "  ❌ FAIL  Same invoice number issued: $N1 == $N2"
  ((FAIL++))
  WARNS+=("Concurrent invoice number collision!")
fi

# 4d. Edit invoice → get it
if [[ -n "$INV_ID" ]]; then
  R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/invoices/$INV_ID" -H "$H")
  check "GET /invoices/:id → 200" "200" "$R"

  # 4e. Edit invoice before GSTR-1 filing
  R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X PATCH "$BASE/invoices/$INV_ID" -H "$H" -H "$CT" \
    -d "{\"items\":[{\"itemId\":\"$ITEM_ID\",\"name\":\"Test Product Live\",\"quantity\":2,\"price\":500,\"taxRate\":18,\"unit\":\"PCS\"}]}")
  B=$(cat /tmp/r.json)
  check "PATCH /invoices/:id (edit before GSTR-1) → 200" "200" "$R"
fi

# 4f. Invoice without customer
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" \
  -d '{"documentType":"INV","items":[{"name":"Walk-in sale","quantity":1,"price":100,"taxRate":0}]}')
B=$(cat /tmp/r.json)
echo "  ⚡ Invoice without customer: HTTP $R — $(echo $B | head -c 200)"

# 4g. Invoice with empty items array
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" \
  -d '{"documentType":"INV","items":[]}')
B=$(cat /tmp/r.json)
echo "  ⚡ Invoice empty items: HTTP $R — $(echo $B | head -c 200)"

# 4h. Invoice with zero price
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" \
  -d '{"documentType":"INV","items":[{"name":"Free item","quantity":1,"price":0,"taxRate":0}]}')
B=$(cat /tmp/r.json)
echo "  ⚡ Invoice with zero price item: HTTP $R — $(echo $B | head -c 200)"

# ──────────────────────────────────────────────────────────
echo ""
echo "❌ MODULE 5: CANCEL INVOICE"

if [[ -n "$INV_ID" ]]; then
  CANC_INV_ID=$(python3 -c "import json; d=json.load(open('/tmp/inv_c1.json')); print(d.get('id',''))" 2>/dev/null)
  if [[ -n "$CANC_INV_ID" ]]; then
    R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X PATCH "$BASE/invoices/$CANC_INV_ID/cancel" \
      -H "$H" -H "$CT" -d '{"reason":"Live test cancellation"}')
    B=$(cat /tmp/r.json)
    check "PATCH /invoices/:id/cancel → 200" "200" "$R"

    # Try editing cancelled invoice → must fail
    R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X PATCH "$BASE/invoices/$CANC_INV_ID" \
      -H "$H" -H "$CT" -d '{"items":[]}')
    check "Edit cancelled invoice → 400 (guard)" "400" "$R"

    # Try cancelling again
    R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X PATCH "$BASE/invoices/$CANC_INV_ID/cancel" \
      -H "$H" -H "$CT" -d '{"reason":"Double cancel attempt"}')
    B=$(cat /tmp/r.json)
    check "Double cancel → 400 (idempotency guard)" "400" "$R"
  fi
fi

# ──────────────────────────────────────────────────────────
echo ""
echo "💰 MODULE 6: PAYMENTS"

if [[ -n "$INV_ID" ]]; then
  R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/invoices/$INV_ID/payments" \
    -H "$H" -H "$CT" -d '{"paymentMode":"UPI","amount":100,"paymentDate":"2026-08-31"}')
  B=$(cat /tmp/r.json)
  check "POST /invoices/:id/payments → 200" "200" "$R"
  echo "     Body: $(echo $B | head -c 200)"

  # Overpayment test
  R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/invoices/$INV_ID/payments" \
    -H "$H" -H "$CT" -d '{"paymentMode":"Cash","amount":99999,"paymentDate":"2026-08-31"}')
  B=$(cat /tmp/r.json)
  echo "  ⚡ Overpayment test: HTTP $R — $(echo $B | head -c 200)"
fi

# ──────────────────────────────────────────────────────────
echo ""
echo "📊 MODULE 7: REPORTS & DASHBOARD"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/dashboard/stats" -H "$H")
check "GET /dashboard/stats → 200" "200" "$R"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/dashboard/tenant-stats" -H "$H")
check "GET /dashboard/tenant-stats → 200" "200" "$R"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/reports/sales" -H "$H")
echo "  ⚡ GET /reports/sales: HTTP $R"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/reports/gst" -H "$H")
echo "  ⚡ GET /reports/gst: HTTP $R"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/ledger/fake-customer-id" -H "$H")
echo "  ⚡ GET /ledger/:customerId: HTTP $R"

# ──────────────────────────────────────────────────────────
echo ""
echo "🏪 MODULE 8: SUPPLIERS & PURCHASES"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/suppliers" -H "$H")
check "GET /suppliers → 200" "200" "$R"

# Create supplier
R=$(curl -s -o /tmp/sup.json -w "%{http_code}" -X POST "$BASE/suppliers" -H "$H" -H "$CT" \
  -d '{"name":"Test Supplier Live","phone":"8888888888","gstin":"29ABCDE1234F1Z5"}')
B=$(cat /tmp/sup.json)
check "POST /suppliers → 200/201" "200" "$R" || check "POST /suppliers → 201" "201" "$R" "$B"
SUP_ID=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('id',''))" 2>/dev/null)
echo "     → Supplier ID: $SUP_ID"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/purchases" -H "$H")
check "GET /purchases → 200" "200" "$R"

# ──────────────────────────────────────────────────────────
echo ""
echo "📋 MODULE 9: GST"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/gst/gstr1/preview" -H "$H")
echo "  ⚡ GET /gst/gstr1/preview: HTTP $R"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/gst/reconcile-gstr2b" \
  -H "$H" -H "$CT" -d '{"portalInvoices":[]}')
B=$(cat /tmp/r.json)
echo "  ⚡ POST /gst/gstr2b/reconcile (empty): HTTP $R — $(echo $B | head -c 200)"

# IRN on non-existent invoice
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/gst/irn/fake-invoice-id" -H "$H" -H "$CT" -d '{}')
check "IRN generate on fake invoice → 400/404" "404" "$R" || check "IRN on fake invoice → 400" "400" "$R" "$(cat /tmp/r.json)"

# ──────────────────────────────────────────────────────────
echo ""
echo "🔒 MODULE 10: SECURITY / AUTH GUARDS"

# Access without token
for EP in "invoices" "customers" "items" "suppliers" "purchases" "dashboard/stats" "reports/sales"; do
  R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/$EP")
  check "GET /$EP without token → 401" "401" "$R"
done

# Access stock transfer without token (previously unprotected)
R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/invoices/stock-transfers")
check "GET /invoices/stock-transfers without token → 401" "401" "$R"

# Malformed JWT
R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/invoices" -H "Authorization: Bearer FAKE.TOKEN.HERE")
check "Malformed JWT → 401" "401" "$R"

# ──────────────────────────────────────────────────────────
echo ""
echo "⚡ MODULE 11: EDGE CASES"

# SQL injection attempt in query param
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -G "$BASE/invoices" -H "$H" \
  --data-urlencode "search='; DROP TABLE \"Invoice\"; --")
check "SQL injection in search param → safe (200/400)" "200" "$R" || check "SQL inject → 400" "400" "$R" "safe"

# XSS in customer name
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/customers" -H "$H" -H "$CT" \
  -d '{"name":"<script>alert(1)</script>","phone":"7777777770"}')
B=$(cat /tmp/r.json)
SAVED_NAME=$(echo "$B" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('name',''))" 2>/dev/null)
echo "  ⚡ XSS in customer name: HTTP $R, Saved as: '$SAVED_NAME'"
if echo "$SAVED_NAME" | grep -q "<script>"; then
  echo "  ⚠️  WARN XSS stored as-is (not sanitized)"
  WARNS+=("XSS: script tag stored raw in customer name")
else
  echo "  ✅ XSS payload was sanitized/escaped"
fi

# Very large payload
R=$(curl -s -o /tmp/r.json -w "%{http_code}" -X POST "$BASE/invoices" -H "$H" -H "$CT" \
  -d "$(python3 -c 'import json; print(json.dumps({"documentType":"INV","items":[{"name":"x","quantity":1,"price":1,"taxRate":0}]*500}))')")
echo "  ⚡ 500-item invoice payload: HTTP $R"

# ──────────────────────────────────────────────────────────
echo ""
echo "🏢 MODULE 12: SETTINGS & TENANT"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/tenants/$TENANT" -H "$H")
check "GET /tenants/:id → 200" "200" "$R"

R=$(curl -s -o /tmp/r.json -w "%{http_code}" "$BASE/tenants/branches" -H "$H")
echo "  ⚡ GET /tenants/branches: HTTP $R"

# ──────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════════════════════"
echo "  LIVE TEST SUMMARY — $(date '+%H:%M:%S')"
echo "════════════════════════════════════════════════════════"
echo "  ✅ Passed: $PASS"
echo "  ❌ Failed: $FAIL"
echo "  📊 Total:  $((PASS + FAIL))"

if [[ ${#WARNS[@]} -gt 0 ]]; then
  echo ""
  echo "  ⚠️  Issues Found:"
  for W in "${WARNS[@]}"; do
    echo "     • $W"
  done
fi
echo "════════════════════════════════════════════════════════"
