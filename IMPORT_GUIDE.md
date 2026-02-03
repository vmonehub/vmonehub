# Inventory Import Guide - Auto GST Rate Feature

## ✅ What's New
The system now **automatically fetches GST rates** from the HSN Master when you import items!

## 📋 Import Steps

### 1. Prepare Your Excel/CSV File
Ensure your file has these columns (case-insensitive):
- **Name** / Item / Product
- **Material Code** / SKU / Code
- **HSN** / SAC
- **Price** / Rate / Selling Price
- **Stock** / Qty / Quantity / Balance
- **Unit** / UOM (optional, defaults to PCS)

### 2. Example File Structure
```
Name              | Material Code | HSN  | Price  | Stock | Unit
C45 FLAT (-)      | MAT001       | 101  | 106.80 | 2894  | KGS
C45 FLAT 130 X 25 | MAT002       | 101  | 73.50  | 128   | KGS
D2 FLAT 100 X 20  | MAT003       | 7228 | 310.00 | 90    | KGS
```

### 3. Import Process
1. Go to **Inventory** page
2. Click **Import** button
3. Select your Excel/CSV file
4. Review the preview
5. Click **Import Now**

### 4. What Happens Automatically
For each item with an HSN code:
- ✅ System fetches GST rate from HSN Master
- ✅ Auto-populates the `taxRate` field
- ✅ Logs: "✅ Found GST rate 18% for HSN 101"

### 5. Success Message
You'll see:
```
Successfully imported 50 items
45 items have GST rates auto-filled from HSN master
```

## 🔍 Verification

### Check in Browser Console (F12)
Look for logs like:
```
✅ Found GST rate 18% for HSN 101
✅ Found GST rate 12% for HSN 7228
```

### Check in Billing Page
1. Add items to cart
2. GST should now show correctly
3. Example: "Rate: 106.8 + 18% Tax" (instead of 0%)

## ⚠️ Important Notes

1. **HSN Code Must Exist in Master**
   - If HSN code is not in the master, GST rate will be 0
   - You can add HSN codes via Admin → Master Data

2. **Material Code vs HSN Code**
   - Material Code → Goes to SKU field (your internal code)
   - HSN Code → Goes to hsnCode field (used for GST lookup)

3. **Existing Items**
   - You may want to delete existing items first
   - Or import with different names to avoid duplicates

## 🎯 Expected Result

After import, when you go to **Billing** and add items:
- Subtotal: ₹180.30
- Total Tax (GST): ₹32.45 (18% of ₹180.30)
- Grand Total: ₹212.75

No more ₹0.00 GST! 🎉
