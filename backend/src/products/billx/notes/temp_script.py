import re
import sys


def main():
    service_path = (
        "/Users/balamurugan/Workspace/vmoneplatform/backend/src/notes/notes.service.ts"
    )
    with open(service_path, "r") as f:
        content = f.read()

    # We need to extract getCreditNoteRegister and getCreditNoteById and replace Credit/credit with Debit/debit

    # 1. getCreditNoteRegister
    match_register = re.search(
        r"async getCreditNoteRegister\(.*?^  }", content, re.MULTILINE | re.DOTALL
    )
    if not match_register:
        print("Could not find getCreditNoteRegister")
        return

    register_code = match_register.group(0)
    debit_register_code = (
        register_code.replace("CreditNote", "DebitNote")
        .replace("creditNote", "debitNote")
        .replace("getCreditNoteRegister", "getDebitNoteRegister")
        .replace("CN-", "DN-")
    )
    # customerCredit -> supplierCredit, customer -> supplier
    # But wait, Debit Note handles BOTH Sales and Purchase.
    # CreditNote handled only Sales.
    # Debit Note Register needs to be adapted for both!

    print("We should write a proper getDebitNoteRegister")


if __name__ == "__main__":
    main()
