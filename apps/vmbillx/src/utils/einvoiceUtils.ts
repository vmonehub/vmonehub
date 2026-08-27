import { EInvoiceFormState } from '../components/gst/types';

export const mapStateToIrpPayload = (state: EInvoiceFormState, shop: any) => {
    const { basic, buyer, items, transport, export: exp, dispatch, shipping } = state;
    
    // Total calculation
    const AssVal = items.reduce((acc, item) => acc + (item.qty * item.price), 0);
    const CgstVal = items.reduce((acc, item) => acc + (item.qty * item.price * (item.taxRate / 200)), 0); // Simplified
    // ... we should use proper IGST vs CGST logic here

    const payload: any = {
        Version: "1.1",
        TranDtls: {
            TaxSch: "GST",
            SupTyp: basic.supplyType,
            RegRev: basic.reverseCharge ? "Y" : "N",
            IgstOnIntra: basic.igstOnIntra ? "Y" : "N"
        },
        DocDtls: {
            Typ: basic.docType,
            No: basic.docNumber,
            Dt: formatDate(basic.docDate)
        },
        SellerDtls: {
            Gstin: shop.gstin,
            LglNm: shop.name,
            Addr1: shop.address || "",
            Loc: shop.city || "",
            Pin: parseInt(shop.pincode, 10),
            Stcd: shop.stateCode
        },
        BuyerDtls: {
            Gstin: buyer.gstin || "URP",
            LglNm: buyer.name,
            Pos: buyer.stateCode,
            Addr1: buyer.address,
            Loc: buyer.loc,
            Pin: parseInt(buyer.pincode, 10),
            Stcd: buyer.stateCode
        },
        ItemList: items.map((item, i) => {
            const lineVal = item.qty * item.price;
            return {
                SlNo: String(i + 1),
                PrdDesc: item.name,
                IsServc: "N",
                HsnCd: item.hsn,
                Qty: item.qty,
                Unit: item.unit,
                UnitPrice: item.price,
                TotAmt: lineVal,
                Discount: 0,
                AssAmt: lineVal,
                GstRt: item.taxRate,
                // These need to be calculated based on POS
                IgstAmt: 0, 
                CgstAmt: 0,
                SgstAmt: 0,
                TotItemVal: lineVal // + tax
            };
        }),
        ValDtls: {
            AssVal: AssVal,
            CgstVal: 0,
            SgstVal: 0,
            IgstVal: 0,
            TotInvVal: AssVal // + tax
        }
    };

    if (dispatch.enabled && dispatch.name) {
        payload.DispDtls = {
            Nm: dispatch.name,
            Addr1: dispatch.address,
            Loc: dispatch.loc,
            Pin: parseInt(dispatch.pincode || "0", 10),
            Stcd: dispatch.stateCode
        };
    }

    if (shipping.enabled && shipping.name) {
        payload.ShipDtls = {
            Gstin: shipping.gstin || "URP",
            LglNm: shipping.name,
            Addr1: shipping.address,
            Loc: shipping.loc,
            Pin: parseInt(shipping.pincode || "0", 10),
            Stcd: shipping.stateCode
        };
    }

    if (transport.isEWayBillEnabled) {
        payload.EwbDtls = {
            TransId: transport.transporterId,
            TransName: transport.transporterName,
            TransMode: transport.transporterMode,
            Distance: transport.distance,
            VehNo: transport.vehicleNo,
            VehType: transport.vehicleType
        };
    }

    return payload;
};

function formatDate(dateStr: string) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}
