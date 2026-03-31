import { GoogleGenAI, Type } from "@google/genai";
import { InvoiceData } from "../types/invoice";

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // remove the data URL prefix: "data:application/pdf;base64,"
      resolve(result.split(',')[1]);
    };
    reader.onerror = (error) => reject(error);
  });
};

export const extractInvoiceData = async (file: File): Promise<InvoiceData> => {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("NEXT_PUBLIC_GEMINI_API_KEY environment variable is not set.");
  }
  const ai = new GoogleGenAI({ apiKey: apiKey });

  const base64Data = await fileToBase64(file);

  const prompt = `
    You are an expert invoice processing AI. Analyze the provided invoice PDF and extract the following information.
    Provide the response in a structured JSON format.
    - invoiceNumber: The unique identifier for the invoice.
    - invoiceDate: The date the invoice was issued.
    - dueDate: The date the payment is due.
    - totalAmount: The final total amount of the invoice.
    - currency: The currency of the invoice amounts (e.g., INR, USD, EUR).
    - vendorName: The name of the company that sent the invoice.
    - vendorAddress: The full address of the vendor.
    - customerName: The name of the person or company being invoiced.
    - customerAddress: The full address of the customer.
    - supplierGstin: The GSTIN of the vendor or supplier.
    - cgst: The total CGST amount.
    - sgst: The total SGST amount.
    - rawText: Extract around 15-20 distinct short text snippets from the invoice that the user might drag and drop later (e.g. "Tax", "Invoice", "Buyer's", specific IDs).
    - lineItems: A list of all items, including their description, quantity, unit price, line total, hsnCode, and taxPercentage.
  `;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      invoiceNumber: { type: Type.STRING },
      invoiceDate: { type: Type.STRING },
      dueDate: { type: Type.STRING },
      totalAmount: { type: Type.NUMBER },
      currency: { type: Type.STRING },
      vendorName: { type: Type.STRING },
      vendorAddress: { type: Type.STRING },
      customerName: { type: Type.STRING },
      customerAddress: { type: Type.STRING },
      supplierGstin: { type: Type.STRING },
      cgst: { type: Type.NUMBER },
      sgst: { type: Type.NUMBER },
      rawText: { type: Type.ARRAY, items: { type: Type.STRING } },
      lineItems: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            quantity: { type: Type.NUMBER },
            unitPrice: { type: Type.NUMBER },
            lineTotal: { type: Type.NUMBER },
            hsnCode: { type: Type.STRING },
            taxPercentage: { type: Type.NUMBER },
          },
          required: ["description", "quantity", "unitPrice", "lineTotal"]
        },
      },
    },
    required: [
        "invoiceNumber", 
        "totalAmount",
        "currency",
        "vendorName",
        "lineItems"
    ]
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: {
      parts: [
        { text: prompt },
        {
          inlineData: {
            mimeType: file.type,
            data: base64Data,
          },
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: responseSchema,
    },
  });

  const responseText = response.text?.trim() || "{}";
  try {
    const jsonData = JSON.parse(responseText);
    return jsonData as InvoiceData;
  } catch (e) {
    console.error("Failed to parse JSON response:", responseText);
    throw new Error("The AI returned an invalid data format.");
  }
};
