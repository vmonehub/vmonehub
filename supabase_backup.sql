--
-- PostgreSQL database dump
--

\restrict EOEKJV9eH5ZMdGzf8rr0HiAJORohjyFTEE0H4plE5jcmzxQYkmE1yDfFPPDs5JX

-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.2

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public."User" DROP CONSTRAINT IF EXISTS "User_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."User" DROP CONSTRAINT IF EXISTS "User_createdById_fkey";
ALTER TABLE IF EXISTS ONLY public."User" DROP CONSTRAINT IF EXISTS "User_branchId_fkey";
ALTER TABLE IF EXISTS ONLY public."Tenant" DROP CONSTRAINT IF EXISTS "Tenant_createdById_fkey";
ALTER TABLE IF EXISTS ONLY public."TenantOverride" DROP CONSTRAINT IF EXISTS "TenantOverride_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."TenantMessagingConfig" DROP CONSTRAINT IF EXISTS "TenantMessagingConfig_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."TenantAddOn" DROP CONSTRAINT IF EXISTS "TenantAddOn_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."TenantAddOn" DROP CONSTRAINT IF EXISTS "TenantAddOn_addonId_fkey";
ALTER TABLE IF EXISTS ONLY public."Supplier" DROP CONSTRAINT IF EXISTS "Supplier_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Subscription" DROP CONSTRAINT IF EXISTS "Subscription_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Subscription" DROP CONSTRAINT IF EXISTS "Subscription_planId_fkey";
ALTER TABLE IF EXISTS ONLY public."SubscriptionAuditLog" DROP CONSTRAINT IF EXISTS "SubscriptionAuditLog_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."SubscriptionAddOn" DROP CONSTRAINT IF EXISTS "SubscriptionAddOn_subscriptionId_fkey";
ALTER TABLE IF EXISTS ONLY public."SubscriptionAddOn" DROP CONSTRAINT IF EXISTS "SubscriptionAddOn_addOnId_fkey";
ALTER TABLE IF EXISTS ONLY public."StockAdjustment" DROP CONSTRAINT IF EXISTS "StockAdjustment_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."StockAdjustment" DROP CONSTRAINT IF EXISTS "StockAdjustment_itemId_fkey";
ALTER TABLE IF EXISTS ONLY public."SalesExecutive" DROP CONSTRAINT IF EXISTS "SalesExecutive_userId_fkey";
ALTER TABLE IF EXISTS ONLY public."SalesCommissionRule" DROP CONSTRAINT IF EXISTS "SalesCommissionRule_salesId_fkey";
ALTER TABLE IF EXISTS ONLY public."SalesActivation" DROP CONSTRAINT IF EXISTS "SalesActivation_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."SalesActivation" DROP CONSTRAINT IF EXISTS "SalesActivation_salesId_fkey";
ALTER TABLE IF EXISTS ONLY public."Purchase" DROP CONSTRAINT IF EXISTS "Purchase_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Purchase" DROP CONSTRAINT IF EXISTS "Purchase_supplierId_fkey";
ALTER TABLE IF EXISTS ONLY public."PurchasePayment" DROP CONSTRAINT IF EXISTS "PurchasePayment_purchaseId_fkey";
ALTER TABLE IF EXISTS ONLY public."PurchaseItem" DROP CONSTRAINT IF EXISTS "PurchaseItem_purchaseId_fkey";
ALTER TABLE IF EXISTS ONLY public."PurchaseItem" DROP CONSTRAINT IF EXISTS "PurchaseItem_itemId_fkey";
ALTER TABLE IF EXISTS ONLY public."PlatformSetting" DROP CONSTRAINT IF EXISTS "PlatformSetting_updatedById_fkey";
ALTER TABLE IF EXISTS ONLY public."PlanPricing" DROP CONSTRAINT IF EXISTS "PlanPricing_planId_fkey";
ALTER TABLE IF EXISTS ONLY public."PlanFeature" DROP CONSTRAINT IF EXISTS "PlanFeature_planId_fkey";
ALTER TABLE IF EXISTS ONLY public."Payout" DROP CONSTRAINT IF EXISTS "Payout_salesId_fkey";
ALTER TABLE IF EXISTS ONLY public."Payment" DROP CONSTRAINT IF EXISTS "Payment_invoiceId_fkey";
ALTER TABLE IF EXISTS ONLY public."PaymentRequest" DROP CONSTRAINT IF EXISTS "PaymentRequest_salesId_fkey";
ALTER TABLE IF EXISTS ONLY public."Item" DROP CONSTRAINT IF EXISTS "Item_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Invoice" DROP CONSTRAINT IF EXISTS "Invoice_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Invoice" DROP CONSTRAINT IF EXISTS "Invoice_customerId_fkey";
ALTER TABLE IF EXISTS ONLY public."Invoice" DROP CONSTRAINT IF EXISTS "Invoice_branchId_fkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceShareLog" DROP CONSTRAINT IF EXISTS "InvoiceShareLog_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceShareLog" DROP CONSTRAINT IF EXISTS "InvoiceShareLog_invoiceId_fkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceSeries" DROP CONSTRAINT IF EXISTS "InvoiceSeries_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceSeries" DROP CONSTRAINT IF EXISTS "InvoiceSeries_branchId_fkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceItem" DROP CONSTRAINT IF EXISTS "InvoiceItem_itemId_fkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceItem" DROP CONSTRAINT IF EXISTS "InvoiceItem_invoiceId_fkey";
ALTER TABLE IF EXISTS ONLY public."FeatureUsageLog" DROP CONSTRAINT IF EXISTS "FeatureUsageLog_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Expense" DROP CONSTRAINT IF EXISTS "Expense_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."Expense" DROP CONSTRAINT IF EXISTS "Expense_supplierId_fkey";
ALTER TABLE IF EXISTS ONLY public."Customer" DROP CONSTRAINT IF EXISTS "Customer_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."CustomerLedger" DROP CONSTRAINT IF EXISTS "CustomerLedger_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."CustomerLedger" DROP CONSTRAINT IF EXISTS "CustomerLedger_customerId_fkey";
ALTER TABLE IF EXISTS ONLY public."Commission" DROP CONSTRAINT IF EXISTS "Commission_salesId_fkey";
ALTER TABLE IF EXISTS ONLY public."City" DROP CONSTRAINT IF EXISTS "City_stateId_fkey";
ALTER TABLE IF EXISTS ONLY public."Branch" DROP CONSTRAINT IF EXISTS "Branch_tenantId_fkey";
ALTER TABLE IF EXISTS ONLY public."AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_userId_fkey";
ALTER TABLE IF EXISTS ONLY public."AppNotification" DROP CONSTRAINT IF EXISTS "AppNotification_recipientUserId_fkey";
ALTER TABLE IF EXISTS ONLY public."AddonPlanMapping" DROP CONSTRAINT IF EXISTS "AddonPlanMapping_planId_fkey";
ALTER TABLE IF EXISTS ONLY public."AddonPlanMapping" DROP CONSTRAINT IF EXISTS "AddonPlanMapping_addonId_fkey";
ALTER TABLE IF EXISTS ONLY public."AddonFeature" DROP CONSTRAINT IF EXISTS "AddonFeature_addonId_fkey";
DROP INDEX IF EXISTS public."User_phone_key";
DROP INDEX IF EXISTS public."User_email_key";
DROP INDEX IF EXISTS public."UQCMaster_code_key";
DROP INDEX IF EXISTS public."TenantOverride_tenantId_key";
DROP INDEX IF EXISTS public."TenantMessagingConfig_tenantId_updatedAt_idx";
DROP INDEX IF EXISTS public."TenantMessagingConfig_tenantId_key";
DROP INDEX IF EXISTS public."TenantAddOn_tenantId_idx";
DROP INDEX IF EXISTS public."TenantAddOn_addonId_idx";
DROP INDEX IF EXISTS public."Supplier_tenantId_idx";
DROP INDEX IF EXISTS public."Subscription_tenantId_key";
DROP INDEX IF EXISTS public."StockAdjustment_tenantId_idx";
DROP INDEX IF EXISTS public."StockAdjustment_itemId_idx";
DROP INDEX IF EXISTS public."State_name_key";
DROP INDEX IF EXISTS public."State_gstCode_key";
DROP INDEX IF EXISTS public."State_code_key";
DROP INDEX IF EXISTS public."SalesExecutive_userId_key";
DROP INDEX IF EXISTS public."SalesExecutive_employeeId_key";
DROP INDEX IF EXISTS public."SalesCommissionRule_salesId_idx";
DROP INDEX IF EXISTS public."SalesCommissionRule_salesId_action_key";
DROP INDEX IF EXISTS public."SalesActivation_tenantId_key";
DROP INDEX IF EXISTS public."SACMaster_code_key";
DROP INDEX IF EXISTS public."RemovedSalesExecutive_originalId_key";
DROP INDEX IF EXISTS public."Purchase_tenantId_idx";
DROP INDEX IF EXISTS public."Purchase_supplierId_idx";
DROP INDEX IF EXISTS public."PlatformSetting_scope_section_key";
DROP INDEX IF EXISTS public."PlatformSetting_scope_idx";
DROP INDEX IF EXISTS public."PlanPricing_planId_region_interval_key";
DROP INDEX IF EXISTS public."PlanFeature_planId_featureKey_key";
DROP INDEX IF EXISTS public."PincodeMaster_stateName_idx";
DROP INDEX IF EXISTS public."PincodeMaster_pincode_idx";
DROP INDEX IF EXISTS public."PincodeMaster_district_idx";
DROP INDEX IF EXISTS public."PaymentRequest_quotationNumber_key";
DROP INDEX IF EXISTS public."PaymentRequest_linkToken_key";
DROP INDEX IF EXISTS public."InvoiceShareLog_tenantId_invoiceId_createdAt_idx";
DROP INDEX IF EXISTS public."InvoiceSeries_tenantId_branchId_idx";
DROP INDEX IF EXISTS public."InvoiceSeries_tenantId_branchId_documentType_financialYear_key";
DROP INDEX IF EXISTS public."HSNMaster_code_key";
DROP INDEX IF EXISTS public."FeatureUsageLog_tenantId_featureKey_month_year_key";
DROP INDEX IF EXISTS public."Expense_tenantId_idx";
DROP INDEX IF EXISTS public."Expense_supplierId_idx";
DROP INDEX IF EXISTS public."Expense_category_idx";
DROP INDEX IF EXISTS public."CustomerLedger_tenantId_idx";
DROP INDEX IF EXISTS public."CustomerLedger_customerId_idx";
DROP INDEX IF EXISTS public."Coupon_code_key";
DROP INDEX IF EXISTS public."CommissionRule_region_action_key";
DROP INDEX IF EXISTS public."City_stateId_idx";
DROP INDEX IF EXISTS public."City_name_stateId_key";
DROP INDEX IF EXISTS public."Branch_tenantId_idx";
DROP INDEX IF EXISTS public."Branch_tenantId_code_key";
DROP INDEX IF EXISTS public."AppNotification_recipientUserId_isRead_createdAt_idx";
DROP INDEX IF EXISTS public."AppNotification_kind_createdAt_idx";
DROP INDEX IF EXISTS public."AddonPlanMapping_planId_idx";
DROP INDEX IF EXISTS public."AddonPlanMapping_addonId_planId_key";
DROP INDEX IF EXISTS public."AddonFeature_addonId_idx";
ALTER TABLE IF EXISTS ONLY public._prisma_migrations DROP CONSTRAINT IF EXISTS _prisma_migrations_pkey;
ALTER TABLE IF EXISTS ONLY public."User" DROP CONSTRAINT IF EXISTS "User_pkey";
ALTER TABLE IF EXISTS ONLY public."UQCMaster" DROP CONSTRAINT IF EXISTS "UQCMaster_pkey";
ALTER TABLE IF EXISTS ONLY public."Tenant" DROP CONSTRAINT IF EXISTS "Tenant_pkey";
ALTER TABLE IF EXISTS ONLY public."TenantOverride" DROP CONSTRAINT IF EXISTS "TenantOverride_pkey";
ALTER TABLE IF EXISTS ONLY public."TenantMessagingConfig" DROP CONSTRAINT IF EXISTS "TenantMessagingConfig_pkey";
ALTER TABLE IF EXISTS ONLY public."TenantAddOn" DROP CONSTRAINT IF EXISTS "TenantAddOn_pkey";
ALTER TABLE IF EXISTS ONLY public."Supplier" DROP CONSTRAINT IF EXISTS "Supplier_pkey";
ALTER TABLE IF EXISTS ONLY public."Subscription" DROP CONSTRAINT IF EXISTS "Subscription_pkey";
ALTER TABLE IF EXISTS ONLY public."SubscriptionAuditLog" DROP CONSTRAINT IF EXISTS "SubscriptionAuditLog_pkey";
ALTER TABLE IF EXISTS ONLY public."SubscriptionAddOn" DROP CONSTRAINT IF EXISTS "SubscriptionAddOn_pkey";
ALTER TABLE IF EXISTS ONLY public."StockAdjustment" DROP CONSTRAINT IF EXISTS "StockAdjustment_pkey";
ALTER TABLE IF EXISTS ONLY public."State" DROP CONSTRAINT IF EXISTS "State_pkey";
ALTER TABLE IF EXISTS ONLY public."SalesExecutive" DROP CONSTRAINT IF EXISTS "SalesExecutive_pkey";
ALTER TABLE IF EXISTS ONLY public."SalesCommissionRule" DROP CONSTRAINT IF EXISTS "SalesCommissionRule_pkey";
ALTER TABLE IF EXISTS ONLY public."SalesActivation" DROP CONSTRAINT IF EXISTS "SalesActivation_pkey";
ALTER TABLE IF EXISTS ONLY public."SACMaster" DROP CONSTRAINT IF EXISTS "SACMaster_pkey";
ALTER TABLE IF EXISTS ONLY public."RemovedSalesExecutive" DROP CONSTRAINT IF EXISTS "RemovedSalesExecutive_pkey";
ALTER TABLE IF EXISTS ONLY public."Purchase" DROP CONSTRAINT IF EXISTS "Purchase_pkey";
ALTER TABLE IF EXISTS ONLY public."PurchasePayment" DROP CONSTRAINT IF EXISTS "PurchasePayment_pkey";
ALTER TABLE IF EXISTS ONLY public."PurchaseItem" DROP CONSTRAINT IF EXISTS "PurchaseItem_pkey";
ALTER TABLE IF EXISTS ONLY public."PlatformSetting" DROP CONSTRAINT IF EXISTS "PlatformSetting_pkey";
ALTER TABLE IF EXISTS ONLY public."Plan" DROP CONSTRAINT IF EXISTS "Plan_pkey";
ALTER TABLE IF EXISTS ONLY public."PlanPricing" DROP CONSTRAINT IF EXISTS "PlanPricing_pkey";
ALTER TABLE IF EXISTS ONLY public."PlanFeature" DROP CONSTRAINT IF EXISTS "PlanFeature_pkey";
ALTER TABLE IF EXISTS ONLY public."PincodeMaster" DROP CONSTRAINT IF EXISTS "PincodeMaster_pkey";
ALTER TABLE IF EXISTS ONLY public."Payout" DROP CONSTRAINT IF EXISTS "Payout_pkey";
ALTER TABLE IF EXISTS ONLY public."Payment" DROP CONSTRAINT IF EXISTS "Payment_pkey";
ALTER TABLE IF EXISTS ONLY public."PaymentRequest" DROP CONSTRAINT IF EXISTS "PaymentRequest_pkey";
ALTER TABLE IF EXISTS ONLY public."Item" DROP CONSTRAINT IF EXISTS "Item_pkey";
ALTER TABLE IF EXISTS ONLY public."Invoice" DROP CONSTRAINT IF EXISTS "Invoice_pkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceShareLog" DROP CONSTRAINT IF EXISTS "InvoiceShareLog_pkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceSeries" DROP CONSTRAINT IF EXISTS "InvoiceSeries_pkey";
ALTER TABLE IF EXISTS ONLY public."InvoiceItem" DROP CONSTRAINT IF EXISTS "InvoiceItem_pkey";
ALTER TABLE IF EXISTS ONLY public."HSNMaster" DROP CONSTRAINT IF EXISTS "HSNMaster_pkey";
ALTER TABLE IF EXISTS ONLY public."GstStateMaster" DROP CONSTRAINT IF EXISTS "GstStateMaster_pkey";
ALTER TABLE IF EXISTS ONLY public."FeatureUsageLog" DROP CONSTRAINT IF EXISTS "FeatureUsageLog_pkey";
ALTER TABLE IF EXISTS ONLY public."Expense" DROP CONSTRAINT IF EXISTS "Expense_pkey";
ALTER TABLE IF EXISTS ONLY public."Customer" DROP CONSTRAINT IF EXISTS "Customer_pkey";
ALTER TABLE IF EXISTS ONLY public."CustomerLedger" DROP CONSTRAINT IF EXISTS "CustomerLedger_pkey";
ALTER TABLE IF EXISTS ONLY public."Coupon" DROP CONSTRAINT IF EXISTS "Coupon_pkey";
ALTER TABLE IF EXISTS ONLY public."Commission" DROP CONSTRAINT IF EXISTS "Commission_pkey";
ALTER TABLE IF EXISTS ONLY public."CommissionRule" DROP CONSTRAINT IF EXISTS "CommissionRule_pkey";
ALTER TABLE IF EXISTS ONLY public."City" DROP CONSTRAINT IF EXISTS "City_pkey";
ALTER TABLE IF EXISTS ONLY public."Branch" DROP CONSTRAINT IF EXISTS "Branch_pkey";
ALTER TABLE IF EXISTS ONLY public."AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_pkey";
ALTER TABLE IF EXISTS ONLY public."AppNotification" DROP CONSTRAINT IF EXISTS "AppNotification_pkey";
ALTER TABLE IF EXISTS ONLY public."AddonPlanMapping" DROP CONSTRAINT IF EXISTS "AddonPlanMapping_pkey";
ALTER TABLE IF EXISTS ONLY public."AddonFeature" DROP CONSTRAINT IF EXISTS "AddonFeature_pkey";
ALTER TABLE IF EXISTS ONLY public."AddOn" DROP CONSTRAINT IF EXISTS "AddOn_pkey";
DROP TABLE IF EXISTS public._prisma_migrations;
DROP TABLE IF EXISTS public."User";
DROP TABLE IF EXISTS public."UQCMaster";
DROP TABLE IF EXISTS public."TenantOverride";
DROP TABLE IF EXISTS public."TenantMessagingConfig";
DROP TABLE IF EXISTS public."TenantAddOn";
DROP TABLE IF EXISTS public."Tenant";
DROP TABLE IF EXISTS public."Supplier";
DROP TABLE IF EXISTS public."SubscriptionAuditLog";
DROP TABLE IF EXISTS public."SubscriptionAddOn";
DROP TABLE IF EXISTS public."Subscription";
DROP TABLE IF EXISTS public."StockAdjustment";
DROP TABLE IF EXISTS public."State";
DROP TABLE IF EXISTS public."SalesExecutive";
DROP TABLE IF EXISTS public."SalesCommissionRule";
DROP TABLE IF EXISTS public."SalesActivation";
DROP TABLE IF EXISTS public."SACMaster";
DROP TABLE IF EXISTS public."RemovedSalesExecutive";
DROP TABLE IF EXISTS public."PurchasePayment";
DROP TABLE IF EXISTS public."PurchaseItem";
DROP TABLE IF EXISTS public."Purchase";
DROP TABLE IF EXISTS public."PlatformSetting";
DROP TABLE IF EXISTS public."PlanPricing";
DROP TABLE IF EXISTS public."PlanFeature";
DROP TABLE IF EXISTS public."Plan";
DROP TABLE IF EXISTS public."PincodeMaster";
DROP TABLE IF EXISTS public."Payout";
DROP TABLE IF EXISTS public."PaymentRequest";
DROP TABLE IF EXISTS public."Payment";
DROP TABLE IF EXISTS public."Item";
DROP TABLE IF EXISTS public."InvoiceShareLog";
DROP TABLE IF EXISTS public."InvoiceSeries";
DROP TABLE IF EXISTS public."InvoiceItem";
DROP TABLE IF EXISTS public."Invoice";
DROP TABLE IF EXISTS public."HSNMaster";
DROP TABLE IF EXISTS public."GstStateMaster";
DROP TABLE IF EXISTS public."FeatureUsageLog";
DROP TABLE IF EXISTS public."Expense";
DROP TABLE IF EXISTS public."CustomerLedger";
DROP TABLE IF EXISTS public."Customer";
DROP TABLE IF EXISTS public."Coupon";
DROP TABLE IF EXISTS public."CommissionRule";
DROP TABLE IF EXISTS public."Commission";
DROP TABLE IF EXISTS public."City";
DROP TABLE IF EXISTS public."Branch";
DROP TABLE IF EXISTS public."AuditLog";
DROP TABLE IF EXISTS public."AppNotification";
DROP TABLE IF EXISTS public."AddonPlanMapping";
DROP TABLE IF EXISTS public."AddonFeature";
DROP TABLE IF EXISTS public."AddOn";
DROP TYPE IF EXISTS public."UserRole";
DROP TYPE IF EXISTS public."TenantWhatsappMode";
DROP TYPE IF EXISTS public."TenantStatus";
DROP TYPE IF EXISTS public."TenantEmailMode";
DROP TYPE IF EXISTS public."SubscriptionStatus";
DROP TYPE IF EXISTS public."SettingScope";
DROP TYPE IF EXISTS public."SalesStatus";
DROP TYPE IF EXISTS public."RegionType";
DROP TYPE IF EXISTS public."PurchaseStatus";
DROP TYPE IF EXISTS public."PayoutStatus";
DROP TYPE IF EXISTS public."PaymentStatus";
DROP TYPE IF EXISTS public."OnboardingChoice";
DROP TYPE IF EXISTS public."OnboardedBy";
DROP TYPE IF EXISTS public."NotificationKind";
DROP TYPE IF EXISTS public."MessagingChannel";
DROP TYPE IF EXISTS public."ExpenseType";
DROP TYPE IF EXISTS public."DeliveryStatus";
DROP TYPE IF EXISTS public."CouponType";
DROP TYPE IF EXISTS public."CommissionType";
DROP TYPE IF EXISTS public."CommissionStatus";
DROP TYPE IF EXISTS public."CommissionCalcType";
DROP TYPE IF EXISTS public."AdjustmentType";
DROP TYPE IF EXISTS public."AddOnType";
DROP SCHEMA IF EXISTS public;
--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: AddOnType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AddOnType" AS ENUM (
    'BUNDLE',
    'COUNT'
);


--
-- Name: AdjustmentType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AdjustmentType" AS ENUM (
    'ADDITION',
    'SUBTRACTION',
    'SET_ABSOLUTE',
    'DAMAGE',
    'RETURN'
);


--
-- Name: CommissionCalcType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CommissionCalcType" AS ENUM (
    'FIXED',
    'PERCENTAGE'
);


--
-- Name: CommissionStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CommissionStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'PAID',
    'REVERSED'
);


--
-- Name: CommissionType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CommissionType" AS ENUM (
    'ACTIVATION',
    'CONVERSION',
    'RENEWAL'
);


--
-- Name: CouponType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CouponType" AS ENUM (
    'PERCENTAGE',
    'FLAT'
);


--
-- Name: DeliveryStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."DeliveryStatus" AS ENUM (
    'SUCCESS',
    'FAILED'
);


--
-- Name: ExpenseType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ExpenseType" AS ENUM (
    'GENERAL',
    'SUPPLIER'
);


--
-- Name: MessagingChannel; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."MessagingChannel" AS ENUM (
    'EMAIL',
    'WHATSAPP'
);


--
-- Name: NotificationKind; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."NotificationKind" AS ENUM (
    'TENANT_CREATED',
    'PAYMENT_PENDING',
    'PAYMENT_RECEIVED'
);


--
-- Name: OnboardedBy; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."OnboardedBy" AS ENUM (
    'TENANT',
    'ADMIN',
    'SALES'
);


--
-- Name: OnboardingChoice; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."OnboardingChoice" AS ENUM (
    'TRIAL',
    'SUBSCRIPTION'
);


--
-- Name: PaymentStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PaymentStatus" AS ENUM (
    'PENDING',
    'PAID',
    'VERIFIED',
    'FAILED',
    'EXPIRED',
    'REFUNDED'
);


--
-- Name: PayoutStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PayoutStatus" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'PROCESSED',
    'REJECTED'
);


--
-- Name: PurchaseStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PurchaseStatus" AS ENUM (
    'DRAFT',
    'PENDING',
    'PAID',
    'PARTIAL',
    'UNPAID',
    'OVERDUE'
);


--
-- Name: RegionType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."RegionType" AS ENUM (
    'RURAL',
    'SEMI_URBAN',
    'URBAN'
);


--
-- Name: SalesStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SalesStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'REMOVED'
);


--
-- Name: SettingScope; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SettingScope" AS ENUM (
    'ADMIN',
    'TENANT',
    'SALES_EXECUTIVE'
);


--
-- Name: SubscriptionStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SubscriptionStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'PAST_DUE',
    'CANCELLED',
    'TRIAL',
    'EXPIRED'
);


--
-- Name: TenantEmailMode; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TenantEmailMode" AS ENUM (
    'NONE',
    'RESEND',
    'WEBHOOK'
);


--
-- Name: TenantStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TenantStatus" AS ENUM (
    'ACTIVE',
    'SUSPENDED',
    'REMOVED'
);


--
-- Name: TenantWhatsappMode; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TenantWhatsappMode" AS ENUM (
    'NONE',
    'META',
    'WEBHOOK'
);


--
-- Name: UserRole; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."UserRole" AS ENUM (
    'SUPER_ADMIN',
    'SALES_EXECUTIVE',
    'TENANT_ADMIN',
    'TENANT_USER'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: AddOn; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AddOn" (
    id text NOT NULL,
    name text NOT NULL,
    type public."AddOnType" DEFAULT 'BUNDLE'::public."AddOnType" NOT NULL,
    description text,
    price numeric(65,30) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "priceMonthly" numeric(65,30) DEFAULT 0 NOT NULL,
    "priceYearly" numeric(65,30) DEFAULT 0 NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AddonFeature; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AddonFeature" (
    id text NOT NULL,
    "addonId" text NOT NULL,
    "featureKey" text NOT NULL
);


--
-- Name: AddonPlanMapping; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AddonPlanMapping" (
    id text NOT NULL,
    "addonId" text NOT NULL,
    "planId" text NOT NULL,
    "isAvailable" boolean DEFAULT true NOT NULL
);


--
-- Name: AppNotification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AppNotification" (
    id text NOT NULL,
    "recipientUserId" text NOT NULL,
    "recipientRole" public."UserRole" NOT NULL,
    kind public."NotificationKind" NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    "entityType" text,
    "entityId" text,
    metadata jsonb,
    "isRead" boolean DEFAULT false NOT NULL,
    "readAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AuditLog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AuditLog" (
    id text NOT NULL,
    "userId" text,
    action text NOT NULL,
    entity text NOT NULL,
    "entityId" text,
    details jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Branch; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Branch" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    "isMain" boolean DEFAULT false NOT NULL,
    gstin text,
    address text,
    phone text,
    email text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: City; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."City" (
    id text NOT NULL,
    name text NOT NULL,
    "stateId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "regionType" public."RegionType" DEFAULT 'RURAL'::public."RegionType" NOT NULL
);


--
-- Name: Commission; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Commission" (
    id text NOT NULL,
    "salesId" text NOT NULL,
    "tenantId" text,
    amount numeric(65,30) NOT NULL,
    type public."CommissionType" NOT NULL,
    status public."CommissionStatus" DEFAULT 'PENDING'::public."CommissionStatus" NOT NULL,
    description text,
    "approvedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: CommissionRule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CommissionRule" (
    id text NOT NULL,
    region public."RegionType" NOT NULL,
    action text NOT NULL,
    amount numeric(65,30) NOT NULL
);


--
-- Name: Coupon; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Coupon" (
    id text NOT NULL,
    code text NOT NULL,
    type public."CouponType" NOT NULL,
    value numeric(65,30) NOT NULL,
    "expiryDate" timestamp(3) without time zone,
    "usageLimit" integer,
    "usedCount" integer DEFAULT 0 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Customer; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Customer" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    name text NOT NULL,
    phone text,
    gstin text,
    email text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    billing text,
    delivery text,
    "customerCode" text,
    pan text,
    "stateCode" text,
    "stateName" text,
    "creditLimit" numeric(65,30),
    "paymentDays" integer,
    "isActive" boolean DEFAULT true NOT NULL,
    "accountNumber" text,
    "bankName" text,
    "contactPerson" text,
    "ifscCode" text
);


--
-- Name: CustomerLedger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CustomerLedger" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "customerId" text NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    type text NOT NULL,
    "refType" text NOT NULL,
    "refId" text,
    amount numeric(65,30) NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Expense; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Expense" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    type public."ExpenseType" DEFAULT 'GENERAL'::public."ExpenseType" NOT NULL,
    category text NOT NULL,
    "supplierId" text,
    amount numeric(65,30) NOT NULL,
    "gstAmount" numeric(65,30) DEFAULT 0,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "paymentMode" text NOT NULL,
    "referenceNo" text,
    description text,
    "attachmentUrl" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: FeatureUsageLog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."FeatureUsageLog" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "featureKey" text NOT NULL,
    "usageCount" integer DEFAULT 0 NOT NULL,
    month integer NOT NULL,
    year integer NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: GstStateMaster; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."GstStateMaster" (
    state_code character varying(2) NOT NULL,
    state_name character varying(100) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


--
-- Name: HSNMaster; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."HSNMaster" (
    id text NOT NULL,
    code text NOT NULL,
    description text NOT NULL,
    "gstRate" numeric(65,30) NOT NULL,
    type text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Invoice; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Invoice" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "customerId" text,
    number text NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "poNumber" text,
    "poDate" timestamp(3) without time zone,
    "deliveryNote" text,
    "deliveryDate" timestamp(3) without time zone,
    "ewayBillNo" text,
    "vehicleNumber" text,
    "transportMode" text,
    "placeOfSupply" text,
    "paymentTerms" text,
    subtotal numeric(65,30) NOT NULL,
    "taxTotal" numeric(65,30) NOT NULL,
    "grandTotal" numeric(65,30) NOT NULL,
    status text DEFAULT 'DRAFT'::text NOT NULL,
    "paymentStatus" text DEFAULT 'UNPAID'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "amountPaid" numeric(65,30) DEFAULT 0 NOT NULL,
    "balanceDue" numeric(65,30) DEFAULT 0 NOT NULL,
    "paymentMode" text DEFAULT 'Cash'::text NOT NULL,
    "ackNo" text,
    "branchId" text,
    "cgstTotal" numeric(65,30) DEFAULT 0 NOT NULL,
    "documentType" text DEFAULT 'INV'::text,
    "financialYear" text,
    "igstTotal" numeric(65,30) DEFAULT 0 NOT NULL,
    irn text,
    "placeOfDelivery" text,
    "sgstTotal" numeric(65,30) DEFAULT 0 NOT NULL
);


--
-- Name: InvoiceItem; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."InvoiceItem" (
    id text NOT NULL,
    "invoiceId" text NOT NULL,
    "itemId" text,
    description text NOT NULL,
    "hsnCode" text,
    quantity numeric(65,30) NOT NULL,
    unit text,
    "unitPrice" numeric(65,30) NOT NULL,
    "taxRate" numeric(65,30) NOT NULL,
    total numeric(65,30) NOT NULL,
    cgst numeric(65,30) DEFAULT 0 NOT NULL,
    igst numeric(65,30) DEFAULT 0 NOT NULL,
    sgst numeric(65,30) DEFAULT 0 NOT NULL
);


--
-- Name: InvoiceSeries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."InvoiceSeries" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "branchId" text NOT NULL,
    "documentType" text NOT NULL,
    "financialYear" text NOT NULL,
    prefix text NOT NULL,
    "nextNumber" integer DEFAULT 1 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: InvoiceShareLog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."InvoiceShareLog" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "invoiceId" text NOT NULL,
    channel public."MessagingChannel" NOT NULL,
    provider text NOT NULL,
    recipient text NOT NULL,
    status public."DeliveryStatus" NOT NULL,
    "errorMessage" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Item" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    name text NOT NULL,
    sku text,
    "hsnCode" text,
    price numeric(65,30) NOT NULL,
    "taxRate" numeric(65,30) DEFAULT 0.0 NOT NULL,
    unit text,
    stock numeric(65,30) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "conversionFactor" numeric(65,30) DEFAULT 1.0 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "lowStockThreshold" numeric(65,30),
    "purchaseUnit" text,
    "salesUnit" text
);


--
-- Name: Payment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Payment" (
    id text NOT NULL,
    "invoiceId" text NOT NULL,
    amount numeric(65,30) NOT NULL,
    method text NOT NULL,
    reference text,
    "paidAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: PaymentRequest; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PaymentRequest" (
    id text NOT NULL,
    "quotationNumber" text NOT NULL,
    "businessName" text NOT NULL,
    "contactEmail" text NOT NULL,
    "contactPhone" text NOT NULL,
    amount numeric(65,30) NOT NULL,
    "gstAmount" numeric(65,30),
    "totalAmount" numeric(65,30) NOT NULL,
    "paymentMethod" text,
    "paymentLink" text,
    "qrCodeData" text,
    "transactionId" text,
    status public."PaymentStatus" DEFAULT 'PENDING'::public."PaymentStatus" NOT NULL,
    "paidAt" timestamp(3) without time zone,
    "verifiedAt" timestamp(3) without time zone,
    "verifiedBy" text,
    "salesId" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "linkExpiresAt" timestamp(3) without time zone,
    "linkSentAt" timestamp(3) without time zone,
    "linkToken" text,
    "sentViaEmail" boolean DEFAULT false NOT NULL,
    "sentViaSMS" boolean DEFAULT false NOT NULL
);


--
-- Name: Payout; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Payout" (
    id text NOT NULL,
    "salesId" text NOT NULL,
    amount numeric(65,30) NOT NULL,
    status public."PayoutStatus" DEFAULT 'REQUESTED'::public."PayoutStatus" NOT NULL,
    "transactionRef" text,
    "requestedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "processedAt" timestamp(3) without time zone
);


--
-- Name: PincodeMaster; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PincodeMaster" (
    id text NOT NULL,
    pincode text NOT NULL,
    "circleName" text,
    "regionName" text,
    "divisionName" text,
    "officeName" text,
    "officeType" text,
    "deliveryStatus" text,
    district text,
    "stateName" text,
    "gstStateCode" text,
    latitude text,
    longitude text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Plan; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Plan" (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    config jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "branchLimit" integer DEFAULT 1 NOT NULL,
    "invoiceLimit" integer DEFAULT 500 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "monthlyPrice" numeric(65,30) DEFAULT 0 NOT NULL,
    "trialDays" integer DEFAULT 14 NOT NULL,
    "userLimit" integer DEFAULT 1 NOT NULL,
    "yearlyPrice" numeric(65,30) DEFAULT 0 NOT NULL
);


--
-- Name: PlanFeature; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PlanFeature" (
    id text NOT NULL,
    "planId" text NOT NULL,
    "featureKey" text NOT NULL,
    "isEnabled" boolean DEFAULT true NOT NULL
);


--
-- Name: PlanPricing; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PlanPricing" (
    id text NOT NULL,
    "planId" text NOT NULL,
    region public."RegionType" NOT NULL,
    price numeric(65,30) NOT NULL,
    "interval" text DEFAULT 'YEARLY'::text NOT NULL
);


--
-- Name: PlatformSetting; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PlatformSetting" (
    id text NOT NULL,
    scope public."SettingScope" NOT NULL,
    section text NOT NULL,
    data jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "updatedById" text
);


--
-- Name: Purchase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Purchase" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "supplierId" text NOT NULL,
    "invoiceNo" text NOT NULL,
    date timestamp(3) without time zone NOT NULL,
    "dueDate" timestamp(3) without time zone,
    status public."PurchaseStatus" DEFAULT 'UNPAID'::public."PurchaseStatus" NOT NULL,
    "paymentMode" text,
    "paymentRef" text,
    subtotal numeric(65,30) NOT NULL,
    "taxAmount" numeric(65,30) NOT NULL,
    cgst numeric(65,30) DEFAULT 0 NOT NULL,
    sgst numeric(65,30) DEFAULT 0 NOT NULL,
    igst numeric(65,30) DEFAULT 0 NOT NULL,
    rounding numeric(65,30) DEFAULT 0 NOT NULL,
    "totalAmount" numeric(65,30) NOT NULL,
    "paidAmount" numeric(65,30) DEFAULT 0 NOT NULL,
    "balanceDue" numeric(65,30) DEFAULT 0 NOT NULL,
    notes text,
    "attachmentUrl" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: PurchaseItem; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PurchaseItem" (
    id text NOT NULL,
    "purchaseId" text NOT NULL,
    "itemId" text,
    name text NOT NULL,
    "hsnCode" text,
    qty numeric(65,30) NOT NULL,
    "unitPrice" numeric(65,30) NOT NULL,
    "taxRate" numeric(65,30) NOT NULL,
    "taxAmount" numeric(65,30) NOT NULL,
    total numeric(65,30) NOT NULL
);


--
-- Name: PurchasePayment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PurchasePayment" (
    id text NOT NULL,
    "purchaseId" text NOT NULL,
    amount numeric(65,30) NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    mode text NOT NULL,
    reference text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: RemovedSalesExecutive; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RemovedSalesExecutive" (
    id text NOT NULL,
    "originalId" text NOT NULL,
    "userId" text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    phone text,
    "totalEarnings" numeric(65,30) NOT NULL,
    "pendingPayout" numeric(65,30) NOT NULL,
    "totalActivations" integer NOT NULL,
    "totalCommissions" numeric(65,30) NOT NULL,
    "removedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "removedBy" text NOT NULL,
    "removalReason" text,
    "activationsData" jsonb,
    "commissionsData" jsonb,
    "payoutsData" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "passwordHash" text
);


--
-- Name: SACMaster; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SACMaster" (
    id text NOT NULL,
    code text NOT NULL,
    description text NOT NULL,
    "gstRate" numeric(65,30) NOT NULL,
    type text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: SalesActivation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SalesActivation" (
    id text NOT NULL,
    "salesId" text NOT NULL,
    "tenantId" text NOT NULL,
    "activatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    status text DEFAULT 'COMPLETED'::text NOT NULL
);


--
-- Name: SalesCommissionRule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SalesCommissionRule" (
    id text NOT NULL,
    "salesId" text NOT NULL,
    action public."CommissionType" NOT NULL,
    amount numeric(65,30) NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "calcType" public."CommissionCalcType" DEFAULT 'FIXED'::public."CommissionCalcType" NOT NULL
);


--
-- Name: SalesExecutive; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SalesExecutive" (
    id text NOT NULL,
    "userId" text NOT NULL,
    name text NOT NULL,
    "totalEarnings" numeric(65,30) DEFAULT 0.0 NOT NULL,
    "pendingPayout" numeric(65,30) DEFAULT 0.0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "inactivatedAt" timestamp(3) without time zone,
    "inactivatedBy" text,
    "inactiveReason" text,
    status public."SalesStatus" DEFAULT 'ACTIVE'::public."SalesStatus" NOT NULL,
    location text,
    "profileImage" text,
    state text,
    street text,
    pincode text,
    "activeTenantsCount" integer DEFAULT 0 NOT NULL,
    "canOnboardTenants" boolean DEFAULT true NOT NULL,
    department text,
    designation text,
    "employeeId" text,
    "forcePassChange" boolean DEFAULT false NOT NULL,
    "totalTenantsOnboarded" integer DEFAULT 0 NOT NULL,
    email text,
    phone text,
    locality text
);


--
-- Name: State; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."State" (
    id text NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    "gstCode" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: StockAdjustment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."StockAdjustment" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "itemId" text NOT NULL,
    type public."AdjustmentType" NOT NULL,
    quantity numeric(65,30) NOT NULL,
    reason text,
    "referenceNo" text,
    "adjustedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Subscription; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Subscription" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "planId" text NOT NULL,
    status public."SubscriptionStatus" DEFAULT 'ACTIVE'::public."SubscriptionStatus" NOT NULL,
    "startDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "endDate" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    region public."RegionType" DEFAULT 'RURAL'::public."RegionType" NOT NULL,
    "gstInclusive" boolean DEFAULT false NOT NULL,
    "amountPaid" numeric(65,30),
    "autoRenew" boolean DEFAULT false NOT NULL,
    "paymentMethod" text,
    "paymentStatus" public."PaymentStatus" DEFAULT 'PENDING'::public."PaymentStatus" NOT NULL,
    "transactionId" text,
    "billingCycle" text,
    "razorpaySubscriptionId" text
);


--
-- Name: SubscriptionAddOn; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SubscriptionAddOn" (
    id text NOT NULL,
    "subscriptionId" text NOT NULL,
    "addOnId" text NOT NULL,
    "priceAtSubscription" numeric(65,30) NOT NULL
);


--
-- Name: SubscriptionAuditLog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SubscriptionAuditLog" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "actionType" text NOT NULL,
    "previousPlanId" text,
    "newPlanId" text,
    "performedBy" text,
    "timestamp" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb
);


--
-- Name: Supplier; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Supplier" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    name text NOT NULL,
    phone text,
    email text,
    gstin text,
    address text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "accountNumber" text,
    "bankName" text,
    "contactPerson" text,
    "ifscCode" text,
    "isActive" boolean DEFAULT true NOT NULL,
    pan text,
    "paymentDays" integer,
    "stateCode" text,
    "stateName" text
);


--
-- Name: Tenant; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Tenant" (
    id text NOT NULL,
    name text NOT NULL,
    "businessType" text,
    address text,
    gstin text,
    phone text,
    "businessConfig" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    city text,
    state text,
    "stateCode" text,
    street text,
    "createdById" text,
    email text,
    status public."TenantStatus" DEFAULT 'ACTIVE'::public."TenantStatus" NOT NULL,
    "canCreateInvoice" boolean DEFAULT true NOT NULL,
    "isTrial" boolean DEFAULT true NOT NULL,
    "onboardedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "onboardedBy" public."OnboardedBy" DEFAULT 'TENANT'::public."OnboardedBy" NOT NULL,
    "onboardedById" text,
    "onboardingChoice" public."OnboardingChoice" DEFAULT 'TRIAL'::public."OnboardingChoice" NOT NULL,
    "trialEndDate" timestamp(3) without time zone,
    "trialExpired" boolean DEFAULT false NOT NULL,
    "trialStartDate" timestamp(3) without time zone,
    locality text,
    pincode text
);


--
-- Name: TenantAddOn; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TenantAddOn" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "addonId" text NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    "startDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expiryDate" timestamp(3) without time zone NOT NULL,
    status text DEFAULT 'ACTIVE'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: TenantMessagingConfig; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TenantMessagingConfig" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "emailEnabled" boolean DEFAULT false NOT NULL,
    "emailMode" public."TenantEmailMode" DEFAULT 'NONE'::public."TenantEmailMode" NOT NULL,
    "emailFromName" text,
    "emailFromAddress" text,
    "emailReplyTo" text,
    "emailSubjectPrefix" text,
    "emailWebhookUrl" text,
    "emailApiKeyEnc" text,
    "whatsappEnabled" boolean DEFAULT false NOT NULL,
    "whatsappMode" public."TenantWhatsappMode" DEFAULT 'NONE'::public."TenantWhatsappMode" NOT NULL,
    "whatsappBusinessPhone" text,
    "whatsappPhoneNumberId" text,
    "whatsappWebhookUrl" text,
    "whatsappDefaultCountryCode" text DEFAULT '91'::text NOT NULL,
    "whatsappTokenEnc" text,
    "updatedById" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: TenantOverride; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TenantOverride" (
    id text NOT NULL,
    "tenantId" text NOT NULL,
    "userLimit" integer,
    "branchLimit" integer,
    "invoiceLimit" integer,
    "overrideFeatures" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: UQCMaster; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."UQCMaster" (
    id text NOT NULL,
    code text NOT NULL,
    description text NOT NULL,
    type text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: User; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."User" (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text,
    phone text,
    role public."UserRole" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "tenantId" text,
    "createdById" text,
    "isVerified" boolean DEFAULT false NOT NULL,
    "lastLogin" timestamp(3) without time zone,
    "branchId" text
);


--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


--
-- Data for Name: AddOn; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AddOn" (id, name, type, description, price, "createdAt", "isActive", "priceMonthly", "priceYearly", "updatedAt") FROM stdin;
2d54b80c-f78b-4ad7-9351-c82308939b3f	Inventory Pro Pack	BUNDLE	Advanced inventory management bundle	0.000000000000000000000000000000	2026-02-17 07:48:05.206	t	0.000000000000000000000000000000	799.000000000000000000000000000000	2026-02-17 08:29:50.593
70f0b829-9a91-498a-bbe8-3097736a70a8	Automation Pack	BUNDLE	Cloud backup and integrations	0.000000000000000000000000000000	2026-02-17 07:48:12.643	t	0.000000000000000000000000000000	999.000000000000000000000000000000	2026-02-17 08:29:56.547
4fcd92ae-782b-4943-b633-f02e21a17175	Compliance Pack	BUNDLE	E-Invoice and E-Way Bill compliance	0.000000000000000000000000000000	2026-02-17 07:48:21.273	t	0.000000000000000000000000000000	1499.000000000000000000000000000000	2026-02-17 08:30:03.315
31bb8474-2b86-437a-bd4e-a10efd53870e	Scale Pack	COUNT	Add 1 User and 1 Branch	0.000000000000000000000000000000	2026-02-17 07:48:29.239	t	0.000000000000000000000000000000	499.000000000000000000000000000000	2026-02-17 08:30:09.802
4b2222c3-fccd-4549-977a-2167f8f10879	Invoice Booster +1000	COUNT	Add 1000 invoices per year	0.000000000000000000000000000000	2026-02-17 07:48:36.03	t	0.000000000000000000000000000000	499.000000000000000000000000000000	2026-02-17 08:30:15.408
25b10cb3-a8fb-48ce-805e-fe405df08216	Invoice Booster +5000	COUNT	Add 5000 invoices per year	0.000000000000000000000000000000	2026-02-17 07:48:42	t	0.000000000000000000000000000000	1499.000000000000000000000000000000	2026-02-17 08:30:20.058
2375dd4e-9f09-47fb-b634-c5cbcbc5a35c	Purchase Pro Pack	BUNDLE	Advanced purchase management bundle	0.000000000000000000000000000000	2026-02-17 20:17:30.141	t	0.000000000000000000000000000000	799.000000000000000000000000000000	2026-02-17 20:17:30.141
09d37cad-9a13-45e8-81bf-897ad10d66f6	Expense Pro Pack	BUNDLE	Advanced Expense management bundle	0.000000000000000000000000000000	2026-02-17 20:18:44.708	t	0.000000000000000000000000000000	799.000000000000000000000000000000	2026-02-17 20:18:44.708
\.


--
-- Data for Name: AddonFeature; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AddonFeature" (id, "addonId", "featureKey") FROM stdin;
6eb5439e-fbf0-4b0d-9fc7-65f614d3d8f5	2d54b80c-f78b-4ad7-9351-c82308939b3f	advanced_inventory
cd4cf000-ecb4-4c48-9d14-0080875bf272	2d54b80c-f78b-4ad7-9351-c82308939b3f	batch_expiry
34872016-ec15-4302-803a-de497b8b7a41	2d54b80c-f78b-4ad7-9351-c82308939b3f	stock_adjustments
576e98d9-7cca-4eeb-a2b6-d98ef2ccd357	2d54b80c-f78b-4ad7-9351-c82308939b3f	advanced_reports
2db9eadc-39a1-406e-ab10-80270a7db5bd	70f0b829-9a91-498a-bbe8-3097736a70a8	cloud_backup
e039f669-6638-42dc-8ef5-d7e0d0b4d590	70f0b829-9a91-498a-bbe8-3097736a70a8	tally_export
f09b82ae-79b0-4d8e-ae02-a8c778cc615c	70f0b829-9a91-498a-bbe8-3097736a70a8	whatsapp_api
5aeb1f06-4155-4401-8975-5cedfad6eaa7	70f0b829-9a91-498a-bbe8-3097736a70a8	whatsapp_reminders
23deffbd-7822-4f20-99c6-0478fa4978ed	4fcd92ae-782b-4943-b633-f02e21a17175	quote_to_invoice
db05b563-0542-42cc-97db-3c7426fa5c5d	4fcd92ae-782b-4943-b633-f02e21a17175	e_invoice
8619f2e3-089d-4646-89c7-b89799e000a7	4fcd92ae-782b-4943-b633-f02e21a17175	e_way_bill
\.


--
-- Data for Name: AddonPlanMapping; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AddonPlanMapping" (id, "addonId", "planId", "isAvailable") FROM stdin;
097a82e7-f81e-4f87-b32e-4c0cb35243e0	2d54b80c-f78b-4ad7-9351-c82308939b3f	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
8e0d58e8-5d67-4c24-9b58-47687e09a576	70f0b829-9a91-498a-bbe8-3097736a70a8	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
529abac4-1aa9-4ff3-a643-1d177bcb0a41	70f0b829-9a91-498a-bbe8-3097736a70a8	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
ab796e06-90d6-4933-aad2-b4d124bff4ce	4fcd92ae-782b-4943-b633-f02e21a17175	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
15aaac1d-1972-4f19-8277-7ef5c1356ff3	4fcd92ae-782b-4943-b633-f02e21a17175	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
3e8abc81-f77d-4209-9bd2-9e27b0dcd3f9	4fcd92ae-782b-4943-b633-f02e21a17175	3327433e-4418-4704-b7af-779e5923fd58	t
bd8de614-1ba4-4fad-909a-2259806ef7fb	31bb8474-2b86-437a-bd4e-a10efd53870e	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
0745ebef-9dc0-46e3-b720-edd44aaf62ba	31bb8474-2b86-437a-bd4e-a10efd53870e	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
3cf1a964-d5ac-42b8-ac9d-5a18eef0eadf	31bb8474-2b86-437a-bd4e-a10efd53870e	3327433e-4418-4704-b7af-779e5923fd58	t
2c7476a3-068f-4c4c-84bd-c4660fc99cad	31bb8474-2b86-437a-bd4e-a10efd53870e	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	t
7446377b-5b68-431a-a811-a4588a548ba4	4b2222c3-fccd-4549-977a-2167f8f10879	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
3f3a710e-51e3-4949-856e-9feb6f9e4132	4b2222c3-fccd-4549-977a-2167f8f10879	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
724e21d6-86c5-4cbc-ad93-7f817bb2334f	4b2222c3-fccd-4549-977a-2167f8f10879	3327433e-4418-4704-b7af-779e5923fd58	t
d43a982e-2525-49ee-a382-b1b600d47512	25b10cb3-a8fb-48ce-805e-fe405df08216	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
08d54e63-0589-47e3-b47d-c8ae61b36b06	25b10cb3-a8fb-48ce-805e-fe405df08216	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
c72d091c-d035-443b-bccf-cd389c088f3a	25b10cb3-a8fb-48ce-805e-fe405df08216	3327433e-4418-4704-b7af-779e5923fd58	t
717b293a-e627-47ae-90ea-3cd9d336a0c3	2375dd4e-9f09-47fb-b634-c5cbcbc5a35c	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
8877cfea-8e61-49e3-91f8-4e8e3e6d1559	2375dd4e-9f09-47fb-b634-c5cbcbc5a35c	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
17c25a3c-8c0d-4e1e-a651-8d8320894415	09d37cad-9a13-45e8-81bf-897ad10d66f6	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	t
2705813b-d6b5-44ff-96a2-7294459e3333	09d37cad-9a13-45e8-81bf-897ad10d66f6	06aaad10-34a6-4e73-b3be-5d09f9c43de7	t
0b67aeaf-584e-44e4-b34c-597844144225	09d37cad-9a13-45e8-81bf-897ad10d66f6	3327433e-4418-4704-b7af-779e5923fd58	t
\.


--
-- Data for Name: AppNotification; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AppNotification" (id, "recipientUserId", "recipientRole", kind, title, message, "entityType", "entityId", metadata, "isRead", "readAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: AuditLog; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AuditLog" (id, "userId", action, entity, "entityId", details, "createdAt") FROM stdin;
\.


--
-- Data for Name: Branch; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Branch" (id, "tenantId", name, code, "isMain", gstin, address, phone, email, "createdAt", "updatedAt") FROM stdin;
2d650ff2-0968-4b24-8abe-37f180f6530c	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Main Branch	MAIN	t	\N	ekkaduthangal, CHENNAI, TAMIL NADU	\N	\N	2026-02-20 17:19:27.254	2026-02-20 17:19:27.254
\.


--
-- Data for Name: City; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."City" (id, name, "stateId", "createdAt", "updatedAt", "regionType") FROM stdin;
f4c63d59-0475-40ea-86ac-94164a2aa2e3	Visakhapatnam	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
e5ad437a-9709-4a3f-b6cf-76b118c8aabc	Vijayawada	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
6c005eae-5f20-43b1-85b5-bd832a52bdc9	Guntur	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
98253535-ad1f-43b2-a317-f729afb810e5	Nellore	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
c19a1ff0-2109-4f9d-a1c9-078fb14ee332	Kurnool	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
e4559563-da4a-4d9a-b609-45e5bdf002d9	Rajahmundry	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
4e292f7d-e5d5-4543-8bc4-64d0848a0529	Tirupati	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
8069eac6-11a1-4ed4-a78f-201783dd5e64	Kadapa	7f9728a4-0977-4ced-880c-c5d923abfb4b	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919	RURAL
a2b82291-7e09-453c-bea6-a89544dee90e	Itanagar	e7949d3b-375e-4492-8bdc-9030b11e1893	2026-02-21 06:48:36.407	2026-02-21 06:48:36.407	RURAL
16c40b2c-409a-44a4-8a5c-f0f98acb250e	Naharlagun	e7949d3b-375e-4492-8bdc-9030b11e1893	2026-02-21 06:48:36.407	2026-02-21 06:48:36.407	RURAL
8d683729-6897-4967-8612-a1615dbb183d	Pasighat	e7949d3b-375e-4492-8bdc-9030b11e1893	2026-02-21 06:48:36.407	2026-02-21 06:48:36.407	RURAL
ae1d1121-cab7-401f-95ad-fc630e2be2d2	Tawang	e7949d3b-375e-4492-8bdc-9030b11e1893	2026-02-21 06:48:36.407	2026-02-21 06:48:36.407	RURAL
f522b264-bbb2-49a9-b600-dd71bfa1800a	Ziro	e7949d3b-375e-4492-8bdc-9030b11e1893	2026-02-21 06:48:36.407	2026-02-21 06:48:36.407	RURAL
1cb231df-a59f-4d29-adf2-143ce7a9ce43	Guwahati	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
b4304195-78e9-4195-a0b2-6b52d2dde1be	Silchar	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
ee5ce6f1-d02b-4ee4-a829-8df6bbfbac64	Dibrugarh	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
b6a742eb-92be-4bf3-9cd6-eb1da0f80799	Jorhat	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
b52cb40a-83b9-4b0e-b854-b1f0df3b80dc	Nagaon	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
be0d10e6-5f07-442f-ac58-d6bb6c083dc3	Tinsukia	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
e34f2150-e67f-43bd-a593-c8d9007d2fb0	Tezpur	11200cc4-ac62-43a8-8549-dafa99368135	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952	RURAL
5ad5ff26-14f3-4dea-877a-45ab5e238b29	Patna	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
de5405ba-476c-4b41-938a-68427801300a	Gaya	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
e795bcf3-fd53-4212-b369-de634cf4e2d2	Bhagalpur	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
903fcaa8-e9bd-46e2-92db-c4ff4ee6df5f	Muzaffarpur	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
a1e12fc2-f699-4ca8-9d5d-bace2f4adfd3	Purnia	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
b2338a19-807a-416d-917f-94e5447e4507	Darbhanga	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
638c9ab0-0f94-4fac-a2aa-baf98101c79f	Bihar Sharif	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
6408a727-7ba5-4937-81fc-a0c675c17a5d	Arrah	412a00d7-ba5c-49dd-85d9-51718f27745d	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489	RURAL
80f0a300-7718-4aa2-8bea-3de89375a193	Raipur	582e5533-4ae8-4b4f-b8fc-12cd2620cd13	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834	RURAL
ccf437db-42b1-4b4b-a2b2-115df6569621	Bhilai	582e5533-4ae8-4b4f-b8fc-12cd2620cd13	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834	RURAL
5d86a93a-9d24-43b3-9758-6f94cc506fd0	Bilaspur	582e5533-4ae8-4b4f-b8fc-12cd2620cd13	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834	RURAL
967fba53-4105-4e3f-bcb3-812bb351acd6	Korba	582e5533-4ae8-4b4f-b8fc-12cd2620cd13	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834	RURAL
b3fc524b-e3ca-42eb-a5e1-629027e90afc	Durg	582e5533-4ae8-4b4f-b8fc-12cd2620cd13	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834	RURAL
08b9fa35-ec5f-48da-a946-29a31ababd47	Rajnandgaon	582e5533-4ae8-4b4f-b8fc-12cd2620cd13	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834	RURAL
5281c6c6-264f-4e0a-9abb-90aee2f2b5a4	Panaji	485d5097-5223-4610-b318-5487ba743d2d	2026-02-21 06:48:42.173	2026-02-21 06:48:42.173	RURAL
d993449e-a5e4-4c60-a542-82c457a8ae34	Margao	485d5097-5223-4610-b318-5487ba743d2d	2026-02-21 06:48:42.173	2026-02-21 06:48:42.173	RURAL
3bfa8a95-ab4b-47fa-977c-5f5cf86c9285	Vasco da Gama	485d5097-5223-4610-b318-5487ba743d2d	2026-02-21 06:48:42.173	2026-02-21 06:48:42.173	RURAL
58318a85-ed27-489d-9a33-fe2c4962bd8b	Mapusa	485d5097-5223-4610-b318-5487ba743d2d	2026-02-21 06:48:42.173	2026-02-21 06:48:42.173	RURAL
95949752-be5b-454c-9840-5be52e3dbf74	Ponda	485d5097-5223-4610-b318-5487ba743d2d	2026-02-21 06:48:42.173	2026-02-21 06:48:42.173	RURAL
785ee3a0-ed2f-4c4e-9296-3e19485c5426	Ahmedabad	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
ae9ef11f-2ee1-4062-9195-df7d48750d0e	Surat	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
29df50ec-ddb9-4936-9d65-ead40c7f7ad3	Vadodara	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
3df1b119-3b12-438b-818a-53cfced71d89	Rajkot	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
5b594742-1356-4052-b8f9-730650f7ac05	Bhavnagar	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
7f3ad92d-3941-4731-a987-3550b8cc90db	Jamnagar	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
ff29084d-35b6-4929-8de9-b67e9dad3989	Gandhinagar	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
f1fccef8-4282-47be-97bf-ce36a7077876	Junagadh	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
22ea0ce2-e859-41c3-a9be-00ff7a3f00ea	Anand	ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647	RURAL
efc9c283-c742-4cdd-8b20-6d13ebaee231	Faridabad	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
eb307b1d-9e69-4fee-8457-8f9c8c08e312	Gurgaon	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
9a4907c1-afd1-4964-95b5-c3dc8e3f38c6	Panipat	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
ca836844-3c6d-49d1-acd7-9efbe36cfb81	Ambala	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
f92676fb-c1f6-486c-af4b-6ea42168d09f	Yamunanagar	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
2be3feaa-d758-4ce7-83c2-ad6a5f7c90d6	Rohtak	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
21631e3a-1feb-4523-809b-9f6ae89c81ca	Hisar	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
ceb38bd5-fe07-489f-8f99-8c977b0bdc48	Karnal	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
8bbb463d-e546-4176-a9bc-f82a0e5850ec	Sonipat	a29859cf-9b86-48ce-a779-9bc470282329	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031	RURAL
4ae408ee-ddc7-409a-b65b-6156a756cb1d	Shimla	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
302f8dc1-a351-4ef9-a4a1-1edc3401876d	Dharamshala	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
326722ae-11c3-4639-8a7b-ba2713a71936	Solan	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
e3327b69-2c9f-4457-bf0e-d7cbe06bf2a8	Mandi	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
3c73726b-806a-46e3-9c95-12a2204a4113	Kullu	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
bfe47d03-1963-417f-83dd-f71adddcefd0	Manali	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
9cdae3ae-1687-484a-b43f-d726cc5c74c2	Palampur	7ea7ee3a-d5ec-45ea-8775-7d5117036a98	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364	RURAL
b704015c-2361-4d58-8e0e-4e5e591e03e7	Ranchi	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
255c261d-94af-4a1c-80d6-b23b946148ff	Jamshedpur	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
7bae48bc-5e76-435a-8b0e-dde1bbc1c251	Dhanbad	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
44a5fbf3-876e-4231-99a6-52ed054206cb	Bokaro	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
7c6b5acf-efd8-4ebf-bb3e-0846386ab516	Deoghar	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
2bd46d2a-b3d2-42c5-b7c3-c8c5b49c6d3f	Hazaribagh	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
cef923cf-b3ef-4658-9343-9b88c68982d6	Giridih	6dbfdf8a-7115-4996-8026-0a031ee8bffe	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888	RURAL
43e89547-00b3-4710-a642-8e79cac30fce	Bangalore	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
e9511797-9d7e-464e-865e-82379a18601d	Mysore	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
cc629369-f066-44cf-a6da-4c9f15f6a14c	Hubli	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
543f9428-9ad1-4e26-842a-7b8fdc409990	Mangalore	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
80f382b2-6904-4878-9874-4b18adc65694	Belgaum	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
641f4eae-bc99-40d5-b4ba-841606612289	Gulbarga	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
5d2dca43-8d45-495a-84ae-d21f3c7418bb	Davangere	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
9f0523d4-ff68-46b8-bded-04653ad8eb53	Bellary	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
a6ee6824-2efd-4720-8035-158e2139fb37	Tumkur	ddd146c1-8c86-4643-ae40-48d0f02305a8	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234	RURAL
73fe379a-d618-483e-9438-f26b4266ef1a	Thiruvananthapuram	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
6969426d-d8e3-47f0-aa2c-15cf93801451	Kochi	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
7d9e5bcf-b762-49cc-bd46-12add36b665c	Kozhikode	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
f8e9472a-a2a6-47a7-b85a-1be0d5d369fb	Thrissur	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
057c5b15-2d17-4c59-81fd-22efa6dae0bd	Kollam	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
c19941b6-df4b-435f-aa1c-aad1e0fc3c03	Palakkad	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
c69ae404-c3da-495c-9aba-f7665c2e17a3	Alappuzha	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
7c7e3a9f-0501-4eae-919e-5b4c393cb675	Kannur	6478571b-5fc2-4ecd-b722-67211ab5bfb6	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795	RURAL
2df97f32-74a5-438f-8b50-cc21f3366d85	Indore	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
f0bc151b-70bd-4baf-991c-445f9ec74750	Bhopal	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
455ae7bc-99a7-48b9-b0fe-7daea07d248c	Jabalpur	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
28ecbe7e-959b-462c-8506-abd4367a1fb7	Gwalior	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
9813205e-03d2-43bc-b8b0-794babe90a0f	Ujjain	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
bb8deebd-7a40-4cca-b063-a1f6c285d572	Sagar	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
eaea4d3d-f802-477f-a495-6e3f9402ddea	Dewas	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
602a53ab-04a2-4245-8c94-96045f50dbca	Satna	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
b19a556a-b39b-4618-8100-a5976236ddb8	Ratlam	804d584a-8f11-48e1-b527-557a1b710ec0	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132	RURAL
3c9587c4-ff83-4ff2-a49a-33bdb8b04459	Mumbai	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
21f4dc5b-0c2c-4630-a99f-e98924008f0c	Pune	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
62eca597-9863-4329-8263-05f2e0a08659	Nagpur	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
70ee1824-849f-4992-ab75-4004498baa33	Thane	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
0441ebb0-7d90-4b86-b7ea-4bd385aaf645	Nashik	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
e405528a-2b83-4f09-b683-352022b2debf	Aurangabad	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
3425cf20-5fc5-4404-9f66-ef62297138b8	Solapur	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
166be89d-c2f7-48e1-b00d-8f44755682ae	Kolhapur	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
a10e6bab-f40b-44e7-9fb2-f4564d32a422	Amravati	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
2bae45f7-d5ea-48fa-9400-7569452913c1	Navi Mumbai	dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561	RURAL
522c5b3d-6cff-41f8-9812-7dcad7c9edfd	Imphal	58eed242-7250-4f8b-b4d4-b91de2c0e1ca	2026-02-21 06:48:55.013	2026-02-21 06:48:55.013	RURAL
e93a17eb-8705-46bb-88f4-add9198c82a1	Thoubal	58eed242-7250-4f8b-b4d4-b91de2c0e1ca	2026-02-21 06:48:55.013	2026-02-21 06:48:55.013	RURAL
eed4248c-365d-43fa-989a-df039b08bbc3	Bishnupur	58eed242-7250-4f8b-b4d4-b91de2c0e1ca	2026-02-21 06:48:55.013	2026-02-21 06:48:55.013	RURAL
3f403a6f-6958-4934-a4bd-d7c55c571ca9	Churachandpur	58eed242-7250-4f8b-b4d4-b91de2c0e1ca	2026-02-21 06:48:55.013	2026-02-21 06:48:55.013	RURAL
daefba30-9947-4ca7-b418-bec2c5669a33	Shillong	6e86fe58-65a2-47a4-a967-8ba9b417182e	2026-02-21 06:48:56.569	2026-02-21 06:48:56.569	RURAL
bc8cb8ad-25c8-4fcc-a1fd-afbddf90135e	Tura	6e86fe58-65a2-47a4-a967-8ba9b417182e	2026-02-21 06:48:56.569	2026-02-21 06:48:56.569	RURAL
512f795a-9094-45ca-8d4f-3698b6f53061	Nongstoin	6e86fe58-65a2-47a4-a967-8ba9b417182e	2026-02-21 06:48:56.569	2026-02-21 06:48:56.569	RURAL
987eb95f-d00c-4537-926b-3b8d1816a90d	Jowai	6e86fe58-65a2-47a4-a967-8ba9b417182e	2026-02-21 06:48:56.569	2026-02-21 06:48:56.569	RURAL
ff2abb71-c2cb-47a0-8868-a1d038d4fe66	Aizawl	09f2d77f-bcca-42f6-869f-6147b9e4d398	2026-02-21 06:48:57.987	2026-02-21 06:48:57.987	RURAL
62b67abe-84fa-41d1-a8e8-38f077dd6c1e	Agra	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
862d7434-1960-4da8-8f32-cc6c7ede59b0	Lunglei	09f2d77f-bcca-42f6-869f-6147b9e4d398	2026-02-21 06:48:57.987	2026-02-21 06:48:57.987	RURAL
3d6c982b-5ce5-4200-8ec2-8904a7316126	Champhai	09f2d77f-bcca-42f6-869f-6147b9e4d398	2026-02-21 06:48:57.987	2026-02-21 06:48:57.987	RURAL
286f6837-039c-40d9-a62c-ab9e4fdfe999	Serchhip	09f2d77f-bcca-42f6-869f-6147b9e4d398	2026-02-21 06:48:57.987	2026-02-21 06:48:57.987	RURAL
db37471c-447f-464c-8851-56b88c0ec094	Kohima	970c75e9-5d26-481e-a975-11cea51d3f5a	2026-02-21 06:48:59.355	2026-02-21 06:48:59.355	RURAL
1369e5a0-6ee3-4e58-be47-438da05c32db	Dimapur	970c75e9-5d26-481e-a975-11cea51d3f5a	2026-02-21 06:48:59.355	2026-02-21 06:48:59.355	RURAL
411ff358-89f3-4034-974d-3041f5fedc43	Mokokchung	970c75e9-5d26-481e-a975-11cea51d3f5a	2026-02-21 06:48:59.355	2026-02-21 06:48:59.355	RURAL
58556970-ac51-42dc-bc11-a83becb437f0	Tuensang	970c75e9-5d26-481e-a975-11cea51d3f5a	2026-02-21 06:48:59.355	2026-02-21 06:48:59.355	RURAL
ddb185ef-d639-4e66-b9e8-000a227180fb	Bhubaneswar	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
181ae0bc-dec3-400a-a508-3ef0813f9c86	Cuttack	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
bb3b12c4-7fe0-47b1-9ede-ab24f30430c6	Rourkela	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
af5cedd5-38d3-445a-ba9b-0245cb9ad0f7	Berhampur	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
58333bcc-06f2-4a01-a041-f84ae0f07081	Sambalpur	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
0918c944-0aa0-49c9-b9ca-982dd6627857	Puri	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
67744be2-2cf3-4143-9ed8-520ed54ee675	Balasore	6ce702e9-8f87-4109-9f5a-14f0e20ee69d	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803	RURAL
88248742-2d7f-4571-93c4-9a9c82df8ce8	Ludhiana	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
133a1122-7430-4587-896d-43324a333d72	Amritsar	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
edcc21fa-f117-4673-ac03-19bfcfb291d7	Jalandhar	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
42848159-973e-49a0-95a3-4ab56b67308f	Patiala	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
48acc81d-4955-4d90-a433-1256afc9a5a8	Bathinda	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
a7cb1dd7-fcd2-462a-bedf-fbb049d1c8a7	Mohali	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
5652caaf-171d-473e-aaea-76ccc1ffe265	Pathankot	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
84080cea-9280-4237-8bea-bfa180b29173	Hoshiarpur	4051ec73-100a-44f6-be96-07c332926272	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187	RURAL
242023ff-adde-4830-a1b5-06e6686f66f0	Jaipur	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
0aa12d53-09f5-42e8-9c85-a9db8e71271c	Jodhpur	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
4e615417-b9c6-4f2c-a7da-8e5abf630bcc	Kota	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
2e10f30a-ed20-48b9-ae3b-b72d2f15e837	Bikaner	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
3f1b1fff-be43-41f7-b248-710692e0c257	Udaipur	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
c60ceea2-2b35-4fa9-9be3-21dce5235796	Ajmer	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
5847da66-79b1-4f4b-8b1e-fd992cc5d019	Bhilwara	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
8621172d-1d7b-41b6-8013-1dd6619865c5	Alwar	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
2b6c0e83-c955-4653-a589-981ec54bdb5c	Sikar	31280403-7d73-4071-b8df-dc17d27b4e92	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521	RURAL
83a86a81-86cb-4b67-af05-a78796c820ba	Gangtok	319bc3d9-1280-4ea8-a3b0-4042380b06c3	2026-02-21 06:49:04.949	2026-02-21 06:49:04.949	RURAL
771d7a76-d96d-4513-894a-1f35f85c6846	Namchi	319bc3d9-1280-4ea8-a3b0-4042380b06c3	2026-02-21 06:49:04.949	2026-02-21 06:49:04.949	RURAL
db6222b4-b762-4b11-8a31-c5b1f98f8c61	Gyalshing	319bc3d9-1280-4ea8-a3b0-4042380b06c3	2026-02-21 06:49:04.949	2026-02-21 06:49:04.949	RURAL
acca5e22-59c4-47f8-a68d-51d29cef0a75	Mangan	319bc3d9-1280-4ea8-a3b0-4042380b06c3	2026-02-21 06:49:04.949	2026-02-21 06:49:04.949	RURAL
3d2dcdbf-4b54-479a-aee4-9b018ccbd963	Chennai	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
f32bf19a-8a1a-42ed-980d-19d65a5ec56e	Coimbatore	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
23303c4d-1b8f-469f-abac-ed9440ae323a	Madurai	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
3125943b-f919-4587-aa29-c874e86ec0ed	Tiruchirappalli	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
b60c5541-9d4b-4567-bcad-cfba9de5769c	Salem	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
dac0949f-8b18-44ac-aa3d-505c9b992704	Tirunelveli	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
edf5d6bb-7ea0-4da7-9174-64dd72bcb72d	Erode	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
76202851-a23a-4970-beec-5af7f156fe30	Vellore	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
cc102b7f-6999-47f6-b131-eda48eb145ac	Thoothukudi	2b967205-36fd-4abb-887c-b81ff4470404	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431	RURAL
5781bc37-6919-46b0-8bad-f0a065c3e862	Hyderabad	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
e3c2fd1a-1d31-4ba7-8016-79c1cfd1327a	Warangal	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
073736d6-25ec-4d56-8528-295573a26961	Nizamabad	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
b00171ef-91cb-475d-95e3-efbfe8736925	Khammam	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
1ca6862e-4ae5-4310-94ca-73c9755d195b	Karimnagar	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
11b8f384-816c-45c9-b12f-ce1e9423b95f	Ramagundam	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
de68c80c-d845-41ef-a68c-027ddaea899e	Mahbubnagar	c67b09c7-1be5-44ee-8fbe-624539ff89e1	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859	RURAL
d9611cb2-885a-4871-971e-d92a873e26b9	Agartala	7a277a4b-9de0-48b3-be33-97320da5537d	2026-02-21 06:49:09.2	2026-02-21 06:49:09.2	RURAL
7ae0a8e4-22f5-47be-be6f-8c685cf2e181	Udaipur	7a277a4b-9de0-48b3-be33-97320da5537d	2026-02-21 06:49:09.2	2026-02-21 06:49:09.2	RURAL
da910e43-5c36-4cb5-bc7c-aeeb62d638df	Dharmanagar	7a277a4b-9de0-48b3-be33-97320da5537d	2026-02-21 06:49:09.2	2026-02-21 06:49:09.2	RURAL
118b7603-a2df-4877-bbb7-3019bd9c6251	Kailashahar	7a277a4b-9de0-48b3-be33-97320da5537d	2026-02-21 06:49:09.2	2026-02-21 06:49:09.2	RURAL
33d40644-fd4e-4c1a-9eac-ca24d8b3035b	Lucknow	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
bfb0ac86-e3bd-48cf-bace-458be18a6749	Kanpur	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
cce0dbb9-91d5-4d2c-b2ca-ade6bb8e35de	Ghaziabad	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
f667e58c-ba78-4a63-bdb1-923aea55c896	Varanasi	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
a1979778-96a9-4d42-9428-9572fc875ffb	Meerut	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
aff19259-f3fc-4222-a875-81d51a021252	Allahabad	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
28dc2154-1112-430a-9dd7-d574cadc6e9b	Bareilly	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
d5f63b18-b88c-4802-ab92-1c7475803976	Aligarh	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
da6454b6-3cfc-4973-8f4c-7bec648618b7	Noida	f53731a4-e3a1-4d53-918d-afe1988afcfa	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572	RURAL
518656fa-6865-4897-aac6-a6c04848e65e	Dehradun	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
4fa9f065-4ad4-4869-a377-6703d708a818	Haridwar	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
a96fc86e-0127-4384-a63a-4c8c102acb46	Roorkee	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
7ab93dc7-b0aa-48bb-b721-72e3376a42cb	Haldwani	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
eb6626bd-f3bd-4abe-94c7-4c61cad5c3a3	Rudrapur	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
0518219d-3857-427f-9c20-eb253c15af9f	Kashipur	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
3e1daac0-d98d-4027-8bfa-ba8fc9c08353	Rishikesh	83fdb00b-8f06-4e02-8d87-8769fbb40c61	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972	RURAL
3c2dfaca-e6c7-4fbf-a0cb-d0765573a715	Kolkata	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
66830319-cf71-4fc9-95cd-dfd5b1ff56a8	Howrah	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
60fa63a2-c658-4257-9149-fbb0c3b34155	Durgapur	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
1534610d-1536-4307-bec3-78d8080c542d	Asansol	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
59d9fce0-b653-46ae-b139-94ce13fd5d4f	Siliguri	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
c713d3bc-4d0a-4045-9343-03e3b79b10d2	Bardhaman	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
225e3d27-5d12-4cb8-b728-a6e5db46b1ba	Malda	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
b8299637-aeea-4e1d-9897-58d9c6f3427e	Kharagpur	2225eb8e-80a5-4648-9169-c6684ab8e823	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342	RURAL
2f2c0248-0bab-4923-9465-2064bd7f72ee	Port Blair	1f50b09a-57c9-4e66-8d0b-2aba78ac97a4	2026-02-21 06:49:14.815	2026-02-21 06:49:14.815	RURAL
d37ca3cd-7bb7-486c-bd04-06c0ead40f21	Car Nicobar	1f50b09a-57c9-4e66-8d0b-2aba78ac97a4	2026-02-21 06:49:14.815	2026-02-21 06:49:14.815	RURAL
56c0b20f-4398-4cbf-a42e-492ac0cde044	Diglipur	1f50b09a-57c9-4e66-8d0b-2aba78ac97a4	2026-02-21 06:49:14.815	2026-02-21 06:49:14.815	RURAL
dbfa1842-a25c-4485-bea3-718491c9dac0	Chandigarh	24e3419a-dc63-41aa-859f-2d1f615944cd	2026-02-21 06:49:16.155	2026-02-21 06:49:16.155	RURAL
69da91ff-ad99-4047-bfbc-861add3acadb	Daman	67812f29-6119-4b48-9994-855bda55ae75	2026-02-21 06:49:17.584	2026-02-21 06:49:17.584	RURAL
5dab8e37-05a8-42f8-85e9-7040576cda58	Diu	67812f29-6119-4b48-9994-855bda55ae75	2026-02-21 06:49:17.584	2026-02-21 06:49:17.584	RURAL
94606511-e86d-4925-9eff-e79ee614139c	Silvassa	67812f29-6119-4b48-9994-855bda55ae75	2026-02-21 06:49:17.584	2026-02-21 06:49:17.584	RURAL
7d3dcb88-6917-4e79-8785-25775dbeef4a	New Delhi	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
0ac71a29-c2f7-4a45-b974-a49ac1c722ca	North Delhi	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
00fec245-7b06-4418-b00a-f388a97c04d0	South Delhi	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
ee67f6da-7327-4aca-a358-a0232562a4fd	East Delhi	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
caaad7f9-9f15-4cd4-8a98-1bf1c0fd77a0	West Delhi	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
f2bf1141-bf1f-4f80-9e29-aaf8791303d3	Central Delhi	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
e737d562-3ae9-4807-b606-7c9df1324388	Dwarka	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
9c671395-602f-43a4-9b4f-16899f8895c4	Rohini	22ae85af-614e-4b9c-a543-61d4e764ab78	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256	RURAL
a24e8311-7708-4440-a329-7ed45f04e356	Srinagar	adf469ce-65c5-4445-91b8-8523856786a9	2026-02-21 06:49:20.826	2026-02-21 06:49:20.826	RURAL
0a200273-d2a5-4929-9d61-7839f65ccb14	Jammu	adf469ce-65c5-4445-91b8-8523856786a9	2026-02-21 06:49:20.826	2026-02-21 06:49:20.826	RURAL
b146008c-103d-4cbb-80f0-94b66b7a98c4	Anantnag	adf469ce-65c5-4445-91b8-8523856786a9	2026-02-21 06:49:20.826	2026-02-21 06:49:20.826	RURAL
5c63c2e6-93d9-4b06-8207-0f55eaf9ef7e	Baramulla	adf469ce-65c5-4445-91b8-8523856786a9	2026-02-21 06:49:20.826	2026-02-21 06:49:20.826	RURAL
a04653ed-c4c0-4b6e-834b-996290061f1e	Udhampur	adf469ce-65c5-4445-91b8-8523856786a9	2026-02-21 06:49:20.826	2026-02-21 06:49:20.826	RURAL
4b986d14-cd38-4772-a2c3-4cf24bbda994	Leh	3b7925c9-da42-4588-8a03-1e5ee7ce3da5	2026-02-21 06:49:22.498	2026-02-21 06:49:22.498	RURAL
2402b679-30a0-4de9-bd43-e8a00bfa3cae	Kargil	3b7925c9-da42-4588-8a03-1e5ee7ce3da5	2026-02-21 06:49:22.498	2026-02-21 06:49:22.498	RURAL
381168f1-1fe5-4887-b4ac-54d08f8e5a87	Kavaratti	becf0c68-5041-4ccf-8e4e-33f1a7b04414	2026-02-21 06:49:23.877	2026-02-21 06:49:23.877	RURAL
741dc7a6-e23e-49df-aa71-e70484a40aad	Agatti	becf0c68-5041-4ccf-8e4e-33f1a7b04414	2026-02-21 06:49:23.877	2026-02-21 06:49:23.877	RURAL
821e801f-70d2-40c8-bf3c-d252edfa55ca	Amini	becf0c68-5041-4ccf-8e4e-33f1a7b04414	2026-02-21 06:49:23.877	2026-02-21 06:49:23.877	RURAL
4e48e6c9-b513-44e7-a960-60f23a234218	Puducherry	8af62801-3d3c-42a9-a12f-a623729a62c6	2026-02-21 06:49:25.256	2026-02-21 06:49:25.256	RURAL
d7de21a6-e289-4e01-86a6-46be9e3ca1ce	Karaikal	8af62801-3d3c-42a9-a12f-a623729a62c6	2026-02-21 06:49:25.256	2026-02-21 06:49:25.256	RURAL
0fbbd04c-c47c-49f1-b170-1d36bef002a0	Mahe	8af62801-3d3c-42a9-a12f-a623729a62c6	2026-02-21 06:49:25.256	2026-02-21 06:49:25.256	RURAL
86e0a300-3099-4d2a-978f-12c9cdea4a01	Yanam	8af62801-3d3c-42a9-a12f-a623729a62c6	2026-02-21 06:49:25.256	2026-02-21 06:49:25.256	RURAL
\.


--
-- Data for Name: Commission; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Commission" (id, "salesId", "tenantId", amount, type, status, description, "approvedAt", "createdAt", "updatedAt") FROM stdin;
e1f55a7c-649a-45dd-9e0f-5e05baf52a64	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	799.900000000000000000000000000000	ACTIVATION	PAID	Activation commission for Reliance Trade Corporation | Approved by a67ee2dc-8a74-4baa-a573-529c36db1294 | Paid by a67ee2dc-8a74-4baa-a573-529c36db1294	2026-02-18 19:48:45.682	2026-02-18 10:52:15.337	2026-02-18 19:48:45.992
8c1fb179-c6d7-477c-a39f-6bf087ea05da	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	f99a9763-6671-43a2-9dc5-45ef98e84483	349.900000000000000000000000000000	ACTIVATION	APPROVED	Activation commission for kamal stores | Approved by a67ee2dc-8a74-4baa-a573-529c36db1294	2026-02-19 02:14:13.274	2026-02-18 02:55:17.577	2026-02-19 02:14:13.276
fbbe68ef-ec35-4107-a013-c7470f9eafdd	4e7627a2-e99b-4d06-b755-c171f11d3251	225c9d12-c10a-45b4-8ee4-2774c79077d6	599.900000000000000000000000000000	ACTIVATION	PENDING	Activation commission for ABC Traders	\N	2026-02-19 05:28:04.72	2026-02-19 09:20:21.984
6b456e4e-6a53-4884-a62f-673602e86341	4e7627a2-e99b-4d06-b755-c171f11d3251	b0c0d08b-2089-4840-8b73-cd4ae34bc4de	199.900000000000000000000000000000	ACTIVATION	PENDING	Activation commission for metro supplies	\N	2026-02-19 05:36:20.525	2026-02-19 09:20:22.32
34548c0c-1fa4-4793-99ef-05be1a06d16e	9be09ca7-b84e-43d3-b389-7b730714ba65	41aa903f-5fca-4b46-921f-dbfb55740803	599.900000000000000000000000000000	ACTIVATION	PENDING	Activation commission for prime electronics	\N	2026-02-19 05:44:35.744	2026-02-19 09:20:43.426
575a8dfd-45fd-4627-96b5-8cd723eda36e	9be09ca7-b84e-43d3-b389-7b730714ba65	bd5f4200-8ff4-4d14-a7ab-7554b9c3457f	349.900000000000000000000000000000	ACTIVATION	PENDING	Activation commission for Elite Textiles	\N	2026-02-19 05:50:21.617	2026-02-19 09:20:43.705
5a6d7be7-8aa8-4c5e-9643-58147546b15b	a0ae517f-02f3-472c-a1a5-506b1eeceba2	974fdac4-f677-48e4-9685-d88e44acbd57	349.900000000000000000000000000000	ACTIVATION	PENDING	Activation commission for Bright Pharma	\N	2026-02-19 05:56:56.055	2026-02-19 09:21:23.415
c2861130-8bfc-4c55-8d4d-8fa5e2f3537d	a0ae517f-02f3-472c-a1a5-506b1eeceba2	00a93a69-204b-4bcf-8521-eaa11d569171	599.900000000000000000000000000000	ACTIVATION	PENDING	Activation commission for Royal Hardware	\N	2026-02-19 06:01:50.834	2026-02-19 09:21:23.694
\.


--
-- Data for Name: CommissionRule; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CommissionRule" (id, region, action, amount) FROM stdin;
\.


--
-- Data for Name: Coupon; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Coupon" (id, code, type, value, "expiryDate", "usageLimit", "usedCount", "isActive", "createdAt") FROM stdin;
\.


--
-- Data for Name: Customer; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Customer" (id, "tenantId", name, phone, gstin, email, "createdAt", "updatedAt", billing, delivery, "customerCode", pan, "stateCode", "stateName", "creditLimit", "paymentDays", "isActive", "accountNumber", "bankName", "contactPerson", "ifscCode") FROM stdin;
442939e5-3d48-4a8a-9071-81d27f99b961	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	ABC Traders	9876543210	33ABCDE1234F1Z5	abc@traders.com	2026-02-19 08:31:51.369	2026-02-19 08:31:51.369	12 Anna Salai, 12 Anna Salai, Parrys, Chennai, Tamil Nadu, 600001	SIPCOT Industrial Area, SIPCOT Industrial Area, Guindy, Chennai, Tamil Nadu, 600032	CUST001	ABCDE1234F	33	Tamil Nadu	100000.000000000000000000000000000000	30	t	\N	\N	\N	\N
42e6934a-3941-424a-a6b5-488e3c8b774c	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	XYZ Enterprises	9123456780	27AABCD5678K1Z2	xyz@enterprises.com	2026-02-19 08:31:54.005	2026-02-19 08:31:54.005	45 Marine Drive, 45 Marine Drive, Mumbai, Maharashtra, 400001	MIDC Phase 2, MIDC Phase 2, Andheri, Mumbai, Maharashtra, 400093	CUST002	AABCD5678K	27	Maharashtra	250000.000000000000000000000000000000	45	t	\N	\N	\N	\N
43e60ab7-0287-4c06-bb12-195c285d25c9	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Sunrise Agencies	9988776655	29AACCS1234L1Z9	sunrise@agencies.com	2026-02-19 08:31:56.606	2026-02-19 08:31:56.606	MG Road, MG Road, Brigade Road, Bangalore, Karnataka, 560001	Peenya Industrial Area, Peenya Industrial Area, Bangalore, Karnataka, 560058	CUST003	AACCS1234L	29	Karnataka	150000.000000000000000000000000000000	30	t	\N	\N	\N	\N
3e41c46c-e9a7-4d9d-9597-addbd31dcb15	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Greenleaf Distributors	9090909090	24AAACG4321P1Z7	greenleaf@dist.com	2026-02-19 08:31:59.233	2026-02-19 08:31:59.233	Ashram Road, Ashram Road, Ahmedabad, Gujarat, 380001	Vatva GIDC, Vatva GIDC, Ahmedabad, Gujarat, 382445	CUST004	AAACG4321P	24	Gujarat	200000.000000000000000000000000000000	60	t	\N	\N	\N	\N
81979e01-44f8-41c5-a196-a12c0def216b	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Metro Supplies	9871234567	07AAACM7890Q1Z3	metro@supplies.com	2026-02-19 08:32:01.707	2026-02-19 08:32:01.707	Connaught Place, Connaught Place, New Delhi, Delhi, 110001	Okhla Industrial Area, Okhla Industrial Area, New Delhi, Delhi, 110020	CUST005	AAACM7890Q	07	Delhi	175000.000000000000000000000000000000	30	t	\N	\N	\N	\N
10db2692-0a46-4dbe-b71f-92beef5dc0ec	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Royal Hardware	9898989898	32AAECR6789D1Z4	royal@hardware.com	2026-02-19 08:32:04.33	2026-02-19 08:32:04.33	MG Road, MG Road, Kochi, Kerala, 682001	Kalamassery Industrial Area, Kalamassery Industrial Area, Kochi, Kerala, 683104	CUST006	AAECR6789D	32	Kerala	90000.000000000000000000000000000000	30	t	\N	\N	\N	\N
970f41a5-fef5-4cdb-9128-da7d635fc8aa	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Prime Electronics	9000090000	36AACCP3456H1Z8	prime@electronics.com	2026-02-19 08:32:07.095	2026-02-19 08:32:07.095	Banjara Hills, Banjara Hills, Hyderabad, Telangana, 500034	Jeedimetla Industrial Area, Jeedimetla Industrial Area, Hyderabad, Telangana, 500055	CUST007	AACCP3456H	36	Telangana	300000.000000000000000000000000000000	45	t	\N	\N	\N	\N
e377c5d2-730a-44a4-bd81-93bf4c717e52	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Elite Textiles	9888888888	19AACCE1122K1Z6	elite@textiles.com	2026-02-19 08:32:09.712	2026-02-19 08:32:09.712	Park Street, Park Street, Kolkata, West Bengal, 700016	Howrah Industrial Estate, Howrah Industrial Estate, Howrah, West Bengal, 711101	CUST008	AACCE1122K	19	West Bengal	120000.000000000000000000000000000000	30	t	\N	\N	\N	\N
c16ede00-6006-4723-ac2b-7df12ea39895	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Bright Pharma	9777777777	30AACCB7788M1Z2	bright@pharma.com	2026-02-19 08:32:12.338	2026-02-19 08:32:12.338	Panjim Market, Panjim Market, Panaji, Goa, 403001	Verna Industrial Estate, Verna Industrial Estate, Verna, Goa, 403722	CUST009	AACCB7788M	30	Goa	220000.000000000000000000000000000000	60	t	\N	\N	\N	\N
b31ba503-fc4a-4cc9-93db-fb36051a2112	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Skyline Traders	9666666666	23AACCS5566N1Z1	skyline@traders.com	2026-02-19 08:32:14.87	2026-02-19 08:32:14.87	New Market, New Market, Bhopal, Madhya Pradesh, 462001	Govindpura Industrial Area, Govindpura Industrial Area, Bhopal, Madhya Pradesh, 462023	CUST010	AACCS5566N	23	Madhya Pradesh	180000.000000000000000000000000000000	30	t	\N	\N	\N	\N
\.


--
-- Data for Name: CustomerLedger; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."CustomerLedger" (id, "tenantId", "customerId", date, type, "refType", "refId", amount, description, "createdAt") FROM stdin;
9eb20d58-e6bb-4686-ac8c-5f0284bc1e82	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	c16ede00-6006-4723-ac2b-7df12ea39895	2026-02-20 17:19:31.693	DEBIT	INVOICE	fe03e3d5-5b63-41c3-b5c8-34786b639fbd	86.730000000000000000000000000000	Invoice MAIN-IV-25-000001	2026-02-20 17:19:31.694
0f1b0dee-0b7e-414e-a3b6-29716d7fbf06	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	c16ede00-6006-4723-ac2b-7df12ea39895	2026-02-20 17:19:32.064	CREDIT	PAYMENT	fe03e3d5-5b63-41c3-b5c8-34786b639fbd	86.730000000000000000000000000000	Payment for MAIN-IV-25-000001 (Cash)	2026-02-20 17:19:32.065
\.


--
-- Data for Name: Expense; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Expense" (id, "tenantId", type, category, "supplierId", amount, "gstAmount", date, "paymentMode", "referenceNo", description, "attachmentUrl", "createdAt", "updatedAt") FROM stdin;
90048def-53ee-4b6b-835d-af1357e69cd5	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	GENERAL	Travel	\N	2000.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-21 00:00:00	Cash			\N	2026-02-21 13:37:29.193	2026-02-21 13:37:29.193
\.


--
-- Data for Name: FeatureUsageLog; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."FeatureUsageLog" (id, "tenantId", "featureKey", "usageCount", month, year, "updatedAt") FROM stdin;
\.


--
-- Data for Name: GstStateMaster; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."GstStateMaster" (state_code, state_name, is_active, created_at, updated_at) FROM stdin;
01	Jammu & Kashmir	t	2026-02-17 17:06:53.874	2026-02-17 17:17:54.676
02	Himachal Pradesh	t	2026-02-17 17:06:55.192	2026-02-17 17:17:56.222
03	Punjab	t	2026-02-17 17:06:56.484	2026-02-17 17:17:57.646
04	Chandigarh	t	2026-02-17 17:06:57.816	2026-02-17 17:17:59.092
05	Uttarakhand	t	2026-02-17 17:06:59.113	2026-02-17 17:18:00.791
06	Haryana	t	2026-02-17 17:07:00.435	2026-02-17 17:18:02.302
07	Delhi	t	2026-02-17 17:07:01.891	2026-02-17 17:18:03.937
08	Rajasthan	t	2026-02-17 17:07:03.184	2026-02-17 17:18:05.418
09	Uttar Pradesh	t	2026-02-17 17:07:04.512	2026-02-17 17:18:06.869
10	Bihar	t	2026-02-17 17:07:05.81	2026-02-17 17:18:08.397
11	Sikkim	t	2026-02-17 17:07:07.134	2026-02-17 17:18:09.873
12	Arunachal Pradesh	t	2026-02-17 17:07:08.425	2026-02-17 17:18:11.702
13	Nagaland	t	2026-02-17 17:07:09.748	2026-02-17 17:18:13.726
14	Manipur	t	2026-02-17 17:07:11.044	2026-02-17 17:18:15.171
15	Mizoram	t	2026-02-17 17:07:12.379	2026-02-17 17:18:16.654
16	Tripura	t	2026-02-17 17:07:13.667	2026-02-17 17:18:18.142
17	Meghalaya	t	2026-02-17 17:07:14.992	2026-02-17 17:18:19.799
18	Assam	t	2026-02-17 17:07:16.283	2026-02-17 17:18:21.268
19	West Bengal	t	2026-02-17 17:07:17.738	2026-02-17 17:18:22.81
20	Jharkhand	t	2026-02-17 17:07:19.036	2026-02-17 17:18:24.4
21	Odisha	t	2026-02-17 17:07:20.356	2026-02-17 17:18:26.894
22	Chhattisgarh	t	2026-02-17 17:07:21.651	2026-02-17 17:18:28.323
23	Madhya Pradesh	t	2026-02-17 17:07:23.381	2026-02-17 17:18:29.821
24	Gujarat	t	2026-02-17 17:07:24.666	2026-02-17 17:18:31.363
25	Daman & Diu	t	2026-02-17 17:07:25.987	2026-02-17 17:18:32.802
26	Dadra & Nagar Haveli	t	2026-02-17 17:07:27.245	2026-02-17 17:18:34.345
27	Maharashtra	t	2026-02-17 17:07:28.617	2026-02-17 17:18:35.965
28	Andhra Pradesh (Old)	t	2026-02-17 17:07:29.91	2026-02-17 17:18:37.497
29	Karnataka	t	2026-02-17 17:07:31.206	2026-02-17 17:18:38.97
30	Goa	t	2026-02-17 17:07:32.602	2026-02-17 17:18:40.397
31	Lakshadweep	t	2026-02-17 17:07:34.023	2026-02-17 17:18:41.954
32	Kerala	t	2026-02-17 17:07:35.295	2026-02-17 17:18:43.406
33	Tamil Nadu	t	2026-02-17 17:07:36.559	2026-02-17 17:18:44.869
34	Puducherry	t	2026-02-17 17:07:37.935	2026-02-17 17:18:46.299
35	Andaman & Nicobar Islands	t	2026-02-17 17:07:39.224	2026-02-17 17:18:47.76
36	Telangana	t	2026-02-17 17:07:40.514	2026-02-17 17:18:49.201
37	Andhra Pradesh (New)	t	2026-02-17 17:07:41.839	2026-02-17 17:18:50.768
38	Ladakh	t	2026-02-17 17:07:43.18	2026-02-17 17:18:52.439
97	Other Territory	t	2026-02-17 17:07:44.468	2026-02-17 17:18:53.903
99	Centre Jurisdiction	t	2026-02-17 17:07:45.754	2026-02-17 17:18:55.583
\.


--
-- Data for Name: HSNMaster; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."HSNMaster" (id, code, description, "gstRate", type, "createdAt", "updatedAt") FROM stdin;
4083f16c-6b04-4e7f-ac9c-10e029cf1a45	8471	Automatic data processing machines	18.000000000000000000000000000000	GOODS	2026-02-17 08:30:26.413	2026-02-17 08:30:26.413
af5e7746-a34f-493c-b9d9-a6b506da33bc	8473	Parts and accessories for computers	18.000000000000000000000000000000	GOODS	2026-02-17 08:30:27.628	2026-02-17 08:30:27.628
2487f6a9-45ea-4d26-a6ad-01971c22e0b7	8517	Telephone sets, mobile phones	18.000000000000000000000000000000	GOODS	2026-02-17 08:30:28.694	2026-02-17 08:30:28.694
68289a3d-6493-444c-9ba1-8d2422e319d0	1006	Rice	5.000000000000000000000000000000	GOODS	2026-02-17 08:30:29.85	2026-02-17 08:30:29.85
44a7e357-7653-417c-836a-952722b56310	1001	Wheat and meslin	5.000000000000000000000000000000	GOODS	2026-02-17 08:30:31.028	2026-02-17 08:30:31.028
cbd769bb-47fa-4881-a414-53612f2ed40d	0402	Milk and cream	5.000000000000000000000000000000	GOODS	2026-02-17 08:30:32.176	2026-02-17 08:30:32.176
07458baf-6e45-4d82-8937-9bfea5abdc64	1701	Cane or beet sugar	5.000000000000000000000000000000	GOODS	2026-02-17 08:30:33.278	2026-02-17 08:30:33.278
ccaab639-d20e-46b1-863a-2780adb77fbe	6109	T-shirts, singlets	5.000000000000000000000000000000	GOODS	2026-02-17 08:30:34.447	2026-02-17 08:30:34.447
a095a3d1-97af-4538-853f-edfab20cd6d0	6203	Mens suits, trousers	12.000000000000000000000000000000	GOODS	2026-02-17 08:30:35.576	2026-02-17 08:30:35.576
3c5aa662-fbaa-4b28-9cec-c264a427b1e7	4820	Registers, notebooks	12.000000000000000000000000000000	GOODS	2026-02-17 08:30:36.746	2026-02-17 08:30:36.746
1cd03f22-73b1-4aa4-b7cb-5cd6e0d1884e	9608	Pens, pencils	12.000000000000000000000000000000	GOODS	2026-02-17 08:30:37.926	2026-02-17 08:30:37.926
53926209-9310-41c6-a1f7-5f45725cb59b	998314	Information technology software services	18.000000000000000000000000000000	SERVICES	2026-02-17 08:30:39.066	2026-02-17 08:30:39.066
4fffa1fd-07b5-43e9-b4d8-3af3149ddb0f	996511	Accounting, auditing and book-keeping services	18.000000000000000000000000000000	SERVICES	2026-02-17 08:30:40.223	2026-02-17 08:30:40.223
14b9fa50-c797-4a24-be90-c1bc2be270bc	997212	Consulting services	18.000000000000000000000000000000	SERVICES	2026-02-17 08:30:41.491	2026-02-17 08:30:41.491
1e949f4b-5ecc-42ab-8b08-d85f53fb745c	996331	Transport of goods by road	5.000000000000000000000000000000	SERVICES	2026-02-17 08:30:42.56	2026-02-17 08:30:42.56
\.


--
-- Data for Name: Invoice; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Invoice" (id, "tenantId", "customerId", number, date, "dueDate", "poNumber", "poDate", "deliveryNote", "deliveryDate", "ewayBillNo", "vehicleNumber", "transportMode", "placeOfSupply", "paymentTerms", subtotal, "taxTotal", "grandTotal", status, "paymentStatus", "createdAt", "updatedAt", "amountPaid", "balanceDue", "paymentMode", "ackNo", "branchId", "cgstTotal", "documentType", "financialYear", "igstTotal", irn, "placeOfDelivery", "sgstTotal") FROM stdin;
fe03e3d5-5b63-41c3-b5c8-34786b639fbd	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	c16ede00-6006-4723-ac2b-7df12ea39895	MAIN-IV-25-000001	2026-02-20 17:19:30.113	\N		\N	\N	\N	\N		Road	33 - Tamil Nadu	\N	73.500000000000000000000000000000	13.230000000000000000000000000000	86.730000000000000000000000000000	PAID	PAID	2026-02-20 17:19:30.113	2026-02-20 17:19:30.113	86.730000000000000000000000000000	0.000000000000000000000000000000	Cash	\N	2d650ff2-0968-4b24-8abe-37f180f6530c	0.000000000000000000000000000000	INV	25-26	13.230000000000000000000000000000	\N	Verna Industrial Estate, Verna Industrial Estate, Verna, Goa, 403722	0.000000000000000000000000000000
\.


--
-- Data for Name: InvoiceItem; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."InvoiceItem" (id, "invoiceId", "itemId", description, "hsnCode", quantity, unit, "unitPrice", "taxRate", total, cgst, igst, sgst) FROM stdin;
4785ce1f-6803-4fd9-98c5-69a323e128c3	fe03e3d5-5b63-41c3-b5c8-34786b639fbd	8153efc0-1e5c-49ea-b0c3-13b5cc83ce13	C45 FLAT 130 X 25	\N	1.000000000000000000000000000000	KGS	73.500000000000000000000000000000	18.000000000000000000000000000000	86.730000000000000000000000000000	0.000000000000000000000000000000	13.230000000000000000000000000000	0.000000000000000000000000000000
\.


--
-- Data for Name: InvoiceSeries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."InvoiceSeries" (id, "tenantId", "branchId", "documentType", "financialYear", prefix, "nextNumber", "createdAt", "updatedAt") FROM stdin;
d71b8b53-9f0d-4692-bf80-fc240fa64c69	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	2d650ff2-0968-4b24-8abe-37f180f6530c	INV	25-26	MAIN-IV	2	2026-02-20 17:19:29.754	2026-02-20 17:19:29.754
\.


--
-- Data for Name: InvoiceShareLog; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."InvoiceShareLog" (id, "tenantId", "invoiceId", channel, provider, recipient, status, "errorMessage", metadata, "createdAt") FROM stdin;
\.


--
-- Data for Name: Item; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Item" (id, "tenantId", name, sku, "hsnCode", price, "taxRate", unit, stock, "createdAt", "updatedAt", "conversionFactor", "isActive", "lowStockThreshold", "purchaseUnit", "salesUnit") FROM stdin;
f81cdb7a-4743-45eb-8e9a-ed32f62240f2	ba47e362-f6ae-48df-a4d3-b0384d23e514	Laptop	\N	1234	45000.000000000000000000000000000000	18.000000000000000000000000000000	PCS	0.000000000000000000000000000000	2026-02-17 08:26:36.812	2026-02-17 08:26:36.812	1.000000000000000000000000000000	t	\N	\N	\N
8a887e63-558b-41e7-9075-394db13d9c8a	ba47e362-f6ae-48df-a4d3-b0384d23e514	Mouse	\N	1234	500.000000000000000000000000000000	18.000000000000000000000000000000	PCS	0.000000000000000000000000000000	2026-02-17 08:26:37.856	2026-02-17 08:26:37.856	1.000000000000000000000000000000	t	\N	\N	\N
8a210fbd-437a-4d7d-8b5e-10172445d532	ba47e362-f6ae-48df-a4d3-b0384d23e514	Rice (1kg)	\N	1234	60.000000000000000000000000000000	5.000000000000000000000000000000	PCS	0.000000000000000000000000000000	2026-02-17 08:26:38.464	2026-02-17 08:26:38.464	1.000000000000000000000000000000	t	\N	\N	\N
4ae8ae15-74e2-4066-85b9-bc192cf610c8	ba47e362-f6ae-48df-a4d3-b0384d23e514	Notebook	\N	1234	40.000000000000000000000000000000	12.000000000000000000000000000000	PCS	0.000000000000000000000000000000	2026-02-17 08:26:39.059	2026-02-17 08:26:39.059	1.000000000000000000000000000000	t	\N	\N	\N
61798cb0-a6f5-4ba2-8e76-b1d70bdcf3c6	ba47e362-f6ae-48df-a4d3-b0384d23e514	Pen	\N	1234	10.000000000000000000000000000000	12.000000000000000000000000000000	PCS	0.000000000000000000000000000000	2026-02-17 08:26:39.657	2026-02-17 08:26:39.657	1.000000000000000000000000000000	t	\N	\N	\N
7804065f-a2fe-4e31-a2ea-56975f70aee7	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	C45 FLAT 150 X 32	IND005	1011090	74.500000000000000000000000000000	0.000000000000000000000000000000	KGS	161.700000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:36.61	1.000000000000000000000000000000	t	\N	\N	\N
ec0f8e83-d245-4471-96a8-b339bcafec34	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	C45 FLAT 80 X 65	IND006	10121	74.500000000000000000000000000000	0.000000000000000000000000000000	KGS	231.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:38.054	1.000000000000000000000000000000	t	\N	\N	\N
787241b5-b21e-4355-8650-a1c0d486d8c0	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 100 X 20	IND007	1012100	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	30.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:39.894	1.000000000000000000000000000000	t	\N	\N	\N
498c7273-9e50-4876-b4af-7e4b74c5d2c0	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 100 X 25	IND008	10129	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	90.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:41.34	1.000000000000000000000000000000	t	\N	\N	\N
650c0d53-ce7a-4772-8e68-80494e0d72ec	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 105 X 20	IND009	1012910	487.420000000000000000000000000000	0.000000000000000000000000000000	KGS	41.350000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:42.829	1.000000000000000000000000000000	t	\N	\N	\N
f3edc5c3-c323-4d31-96c8-be99667bc9d5	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 105 X 25 (-)	IND010	1012990	250.000000000000000000000000000000	0.000000000000000000000000000000	KGS	4.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:44.401	1.000000000000000000000000000000	t	\N	\N	\N
94e3a53b-c8f0-4fa0-b47e-5c28b1e9f0f6	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 105 X 32	IND011	10130	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	70.200000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:45.967	1.000000000000000000000000000000	t	\N	\N	\N
18cce840-e608-4793-85a0-02dc6f6041b9	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 150 X 32	IND012	1013010	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	111.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:47.476	1.000000000000000000000000000000	t	\N	\N	\N
0425db32-08b8-47f8-9bf9-87e527cec62a	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 205 X 32	IND013	1013020	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	145.900000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:48.932	1.000000000000000000000000000000	t	\N	\N	\N
1ffe5311-8b7f-4f15-9396-79749cdd92d8	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 50 X 32	IND014	1013090	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	12.700000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:50.491	1.000000000000000000000000000000	t	\N	\N	\N
181d96f0-7666-4f17-b3d0-8bcee8c0c6ab	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 65 X 32	IND015	10190	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	27.900000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:51.969	1.000000000000000000000000000000	t	\N	\N	\N
108a370e-55f7-401c-a01e-7618927617aa	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 80 X 16 (-)	IND016	1019010	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	4.450000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:53.395	1.000000000000000000000000000000	t	\N	\N	\N
800cfedc-0db8-4000-b4f2-4bb4de44cf2b	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 80 X 20	IND017	1019020	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	47.150000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:54.82	1.000000000000000000000000000000	t	\N	\N	\N
cd42131c-cc05-414e-bb49-d28553f2fc52	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 80 X 25	IND018	1019030	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	30.100000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:56.267	1.000000000000000000000000000000	t	\N	\N	\N
23e9d32c-9eab-4d47-9b9a-2f92bee52d8e	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT 80 X 40	IND019	1019090	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	6.650000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:57.836	1.000000000000000000000000000000	t	\N	\N	\N
03b80874-a293-4610-9445-1dc99410f5a5	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLATS	IND020	102	278.510000000000000000000000000000	0.000000000000000000000000000000	KGS	6732.100000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:59.306	1.000000000000000000000000000000	t	\N	\N	\N
b0eeb558-6da0-496c-9cde-a5ba8f7951b4	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 FLAT-SEZ (-)	IND021	1021010	250.000000000000000000000000000000	0.000000000000000000000000000000	KGS	2.550000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:00.732	1.000000000000000000000000000000	t	\N	\N	\N
1bb1eae4-1658-4dba-9fb8-a2f993109213	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND	IND022	1021020	269.680000000000000000000000000000	0.000000000000000000000000000000	KGS	4407.700000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:02.421	1.000000000000000000000000000000	t	\N	\N	\N
d188e949-1c8d-4a46-8072-589da6ec4b2b	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 100 DIA	IND023	1021030	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	208.050000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:03.876	1.000000000000000000000000000000	t	\N	\N	\N
4dee55c2-1d34-4505-8086-f22451cc2863	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 125 DIA (-)	IND024	1021090	295.000000000000000000000000000000	0.000000000000000000000000000000	KGS	8.100000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:05.445	1.000000000000000000000000000000	t	\N	\N	\N
9711eb6f-29ac-46bb-b522-eb9220c87791	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 140 DIA (-)	IND025	10221	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	12.500000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:06.91	1.000000000000000000000000000000	t	\N	\N	\N
3187aefc-1532-485e-acb4-918396768434	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 180 DIA	IND026	1022110	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	213.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:08.469	1.000000000000000000000000000000	t	\N	\N	\N
d9426ed5-82c0-498f-9e22-fa60d7f34a30	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 20 DIA	IND027	1022120	356.980000000000000000000000000000	0.000000000000000000000000000000	KGS	7.550000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:09.899	1.000000000000000000000000000000	t	\N	\N	\N
e4f0275c-1efc-45dc-866b-66a6c92cde3b	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 22 DIA (-)	IND028	10229	300.000000000000000000000000000000	0.000000000000000000000000000000	KGS	22.100000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:11.24	1.000000000000000000000000000000	t	\N	\N	\N
75cbfd25-0026-456d-a5df-deae1ac5e08b	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 ROUND 80 DIA	IND029	1022910	290.000000000000000000000000000000	0.000000000000000000000000000000	KGS	115.500000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:12.775	1.000000000000000000000000000000	t	\N	\N	\N
9099655a-a3bd-4e0a-9ef2-e87e94fc15b3	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D2 SQUARE (-)	IND030	1022990	310.000000000000000000000000000000	0.000000000000000000000000000000	KGS	252.600000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:14.321	1.000000000000000000000000000000	t	\N	\N	\N
8484b9d7-c2ee-4aa8-90e3-37d75014ffcd	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 FLATS	IND031	10231	147.950000000000000000000000000000	0.000000000000000000000000000000	KGS	36326.950000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:15.795	1.000000000000000000000000000000	t	\N	\N	\N
5d317feb-033c-4a34-ac24-9e240b9a49bd	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 20 DIA	IND033	10239	165.000000000000000000000000000000	0.000000000000000000000000000000	KGS	11.550000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:18.952	1.000000000000000000000000000000	t	\N	\N	\N
08762ac3-0c78-4834-8e5a-ec19cb545524	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 25 DIA	IND034	1023900	150.000000000000000000000000000000	0.000000000000000000000000000000	KGS	65.700000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:20.403	1.000000000000000000000000000000	t	\N	\N	\N
9b80abd9-8e4a-4510-a93c-815a9bd00521	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 26 DIA	IND035	10290	165.000000000000000000000000000000	0.000000000000000000000000000000	KGS	18.550000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:21.946	1.000000000000000000000000000000	t	\N	\N	\N
3c02f3e8-a225-4327-bb3c-13adadbc1b58	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 28 DIA	IND036	1029010	165.000000000000000000000000000000	0.000000000000000000000000000000	KGS	17.350000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:23.426	1.000000000000000000000000000000	t	\N	\N	\N
095738e0-1ea4-4055-9e9e-4b5d72f234a2	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 36 DIA	IND037	1029020	165.000000000000000000000000000000	0.000000000000000000000000000000	KGS	29.400000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:24.908	1.000000000000000000000000000000	t	\N	\N	\N
c8360716-2da5-43c6-be60-cfd4c2233060	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 45 DIA	IND038	1029090	165.000000000000000000000000000000	0.000000000000000000000000000000	KGS	8.350000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:26.422	1.000000000000000000000000000000	t	\N	\N	\N
8153efc0-1e5c-49ea-b0c3-13b5cc83ce13	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	C45 FLAT 130 X 25	IND004	1011020	73.500000000000000000000000000000	0.000000000000000000000000000000	KGS	127.200000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-20 17:19:28.015	1.000000000000000000000000000000	t	\N	\N	\N
04c434e0-654b-4f04-8a1e-3218fd07c8a0	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	C40 FLAT	IND001	1	105.250000000000000000000000000000	0.000000000000000000000000000000	KGS	121.900000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:30.714	1.000000000000000000000000000000	t	\N	\N	\N
ae4f1b59-7727-477b-8e25-0cb629d5475b	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	C45 FLAT (-)	IND002	101	106.800000000000000000000000000000	0.000000000000000000000000000000	KGS	2584.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:32.148	1.000000000000000000000000000000	t	\N	\N	\N
85c4d6e4-acb1-4f4c-bdd9-3f4540725dac	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	C45 FLAT 125 X 16	IND003	1011010	73.500000000000000000000000000000	0.000000000000000000000000000000	KGS	92.750000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 03:59:33.606	1.000000000000000000000000000000	t	\N	\N	\N
46b006ac-4b50-474f-9b75-25fbf680278c	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	D3 ROUND 16 DIA	IND032	1023100	165.000000000000000000000000000000	0.000000000000000000000000000000	KGS	2.000000000000000000000000000000	2026-02-19 03:15:53.64	2026-02-19 04:00:17.432	1.000000000000000000000000000000	t	\N	\N	\N
\.


--
-- Data for Name: Payment; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Payment" (id, "invoiceId", amount, method, reference, "paidAt") FROM stdin;
\.


--
-- Data for Name: PaymentRequest; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PaymentRequest" (id, "quotationNumber", "businessName", "contactEmail", "contactPhone", amount, "gstAmount", "totalAmount", "paymentMethod", "paymentLink", "qrCodeData", "transactionId", status, "paidAt", "verifiedAt", "verifiedBy", "salesId", metadata, "createdAt", "updatedAt", "linkExpiresAt", "linkSentAt", "linkToken", "sentViaEmail", "sentViaSMS") FROM stdin;
a2e70044-cdff-410d-abcc-010c41dc8862	QT-1771479338139	metro supplies	amit@metrosupplies.com	8745238627	2798.000000000000000000000000000000	503.640000000000000000000000000000	3301.640000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=3301.64&cu=INR&tn=Payment%20for%20QT-1771479338139	\N	PAID	2026-02-19 05:36:04.76	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "06aaad10-34a6-4e73-b3be-5d09f9c43de7", "region": "RURAL", "addOnIds": ["2d54b80c-f78b-4ad7-9351-c82308939b3f"], "tenantId": "b0c0d08b-2089-4840-8b73-cd4ae34bc4de", "consumedAt": "2026-02-19T05:36:19.033Z", "quotationNumber": "QT-1771479338139"}	2026-02-19 05:35:59.885	2026-02-19 05:36:19.034	\N	\N	\N	f	f
dcfe8b05-0984-496f-ac18-1d75f054ef64	QT-1771382814147	kamal stores	kamal@gmail.com	9003112973	3499.000000000000000000000000000000	629.819999999999900000000000000000	4128.820000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=4128.82&cu=INR&tn=Payment%20for%20QT-1771382814147	\N	REFUNDED	2026-02-18 02:47:06.185	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "region": "RURAL", "addOnIds": [], "refundPending": true, "duplicateReason": "DUPLICATE_ONBOARDING_PAYMENT", "markedRefundedAt": "2026-02-18T04:02:29.631Z", "duplicateOfPaymentId": "354286d6-6c35-48da-9b96-4070763a58a4"}	2026-02-18 02:46:57.51	2026-02-18 04:02:29.634	\N	\N	\N	f	f
9727bf74-b149-4508-85ed-86fa38d647c4	QT-1771362423292	kamal stores	kamal@gmail.com	9003112973	3499.000000000000000000000000000000	629.819999999999900000000000000000	4128.820000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=4128.82&cu=INR&tn=Payment%20for%20QT-1771362423292	\N	REFUNDED	2026-02-17 21:07:09.026	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "region": "RURAL", "addOnIds": [], "refundPending": true, "duplicateReason": "DUPLICATE_ONBOARDING_PAYMENT", "markedRefundedAt": "2026-02-18T04:02:30.292Z", "duplicateOfPaymentId": "354286d6-6c35-48da-9b96-4070763a58a4"}	2026-02-17 21:07:05.081	2026-02-18 04:02:30.294	\N	\N	\N	f	f
216898fd-04ff-49e0-8f58-075f035aafe4	QT-1771411894764	Reliance Trade Corporation	shafeeq@gmail.com	8015055666	7999.000000000000000000000000000000	1439.820000000000000000000000000000	9438.820000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=9438.82&cu=INR&tn=Payment%20for%20QT-1771411894764	\N	PAID	2026-02-18 10:52:03.272	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "e34f0814-8745-40f4-b0a0-0d91adc7fc0d", "region": "RURAL", "addOnIds": [], "tenantId": "f691c759-9a2a-454e-8c8c-24bd4e53fbe0", "consumedAt": "2026-02-18T10:52:14.415Z", "quotationNumber": "QT-1771411894764"}	2026-02-18 10:51:56.546	2026-02-18 10:52:14.415	\N	\N	\N	f	f
354286d6-6c35-48da-9b96-4070763a58a4	QT-1771383295672	kamal stores	kamal@gmail.com	9003112973	3499.000000000000000000000000000000	629.819999999999900000000000000000	4128.820000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=4128.82&cu=INR&tn=Payment%20for%20QT-1771383295672	\N	PAID	2026-02-18 02:55:06.504	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "region": "RURAL", "addOnIds": [], "tenantId": "f99a9763-6671-43a2-9dc5-45ef98e84483", "reconciledAt": "2026-02-18T18:42:10.807Z"}	2026-02-18 02:54:58.773	2026-02-18 18:42:10.808	\N	\N	\N	f	f
833740e6-40d5-4a25-8b6e-499890ab417f	QT-1771479837561	prime electronics	arjun@primeelectronics.com	6452765907	7498.000000000000000000000000000000	1349.640000000000000000000000000000	8847.639999999999000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=8847.64&cu=INR&tn=Payment%20for%20QT-1771479837561	\N	PAID	2026-02-19 05:44:21.004	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "3327433e-4418-4704-b7af-779e5923fd58", "region": "RURAL", "addOnIds": ["25b10cb3-a8fb-48ce-805e-fe405df08216"], "tenantId": "41aa903f-5fca-4b46-921f-dbfb55740803", "consumedAt": "2026-02-19T05:44:34.251Z", "quotationNumber": "QT-1771479837561"}	2026-02-19 05:44:17.33	2026-02-19 05:44:34.252	\N	\N	\N	f	f
3cb282ba-4fac-4e78-8163-5606d5c16a71	QT-1771478815944	ABC Traders	raj@abctraders.com	9876543221	6798.000000000000000000000000000000	1223.640000000000000000000000000000	8021.639999999999000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=8021.639999999999&cu=INR&tn=Payment%20for%20QT-1771478815944	\N	PAID	2026-02-19 05:27:43.361	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "3327433e-4418-4704-b7af-779e5923fd58", "region": "RURAL", "addOnIds": ["09d37cad-9a13-45e8-81bf-897ad10d66f6"], "tenantId": "225c9d12-c10a-45b4-8ee4-2774c79077d6", "consumedAt": "2026-02-19T05:28:03.243Z", "quotationNumber": "QT-1771478815944"}	2026-02-19 05:27:36.891	2026-02-19 05:28:03.244	\N	\N	\N	f	f
6a1dfe9e-2316-4252-914c-99c68d95fc95	QT-1771480579989	Bright Pharma	naveen@brightpharma.com	9865373537	3998.000000000000000000000000000000	719.640000000000000000000000000000	4717.640000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=4717.64&cu=INR&tn=Payment%20for%20QT-1771480579989	\N	PAID	2026-02-19 05:56:41.689	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "region": "RURAL", "addOnIds": ["31bb8474-2b86-437a-bd4e-a10efd53870e"], "tenantId": "974fdac4-f677-48e4-9685-d88e44acbd57", "consumedAt": "2026-02-19T05:56:54.578Z", "quotationNumber": "QT-1771480579989"}	2026-02-19 05:56:37.772	2026-02-19 05:56:54.58	\N	\N	\N	f	f
8d75b293-b8dc-45b7-9690-860fc3eaf86f	QT-1771480188819	Elite Textiles	subhajit@elite.com	6583462923	4298.000000000000000000000000000000	773.640000000000000000000000000000	5071.640000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=5071.64&cu=INR&tn=Payment%20for%20QT-1771480188819	\N	PAID	2026-02-19 05:50:07.848	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "region": "RURAL", "addOnIds": ["09d37cad-9a13-45e8-81bf-897ad10d66f6"], "tenantId": "bd5f4200-8ff4-4d14-a7ab-7554b9c3457f", "consumedAt": "2026-02-19T05:50:20.134Z", "quotationNumber": "QT-1771480188819"}	2026-02-19 05:50:03.813	2026-02-19 05:50:20.135	\N	\N	\N	f	f
d88f6e0c-8154-4c57-9d75-856d8e5751c0	QT-1771639626182	sathya automobiles	sathay@gmail.com	9003112898	5999.000000000000000000000000000000	1079.820000000000000000000000000000	7078.820000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=7078.82&cu=INR&tn=Payment%20for%20QT-1771639626182	\N	PAID	2026-02-21 02:07:15.362	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "3327433e-4418-4704-b7af-779e5923fd58", "region": "RURAL", "addOnIds": []}	2026-02-21 02:07:10.007	2026-02-21 02:07:15.363	\N	\N	\N	f	f
e6c8f1da-1225-47f3-93ee-aabd5f80a59a	QT-1771480876094	Royal Hardware	joseph@royalhardware.com	9844546377	6498.000000000000000000000000000000	1169.640000000000000000000000000000	7667.639999999999000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=7667.639999999999&cu=INR&tn=Payment%20for%20QT-1771480876094	\N	PAID	2026-02-19 06:01:35.405	\N	\N	\N	{"type": "TENANT_ONBOARDING", "planId": "3327433e-4418-4704-b7af-779e5923fd58", "region": "RURAL", "addOnIds": ["4b2222c3-fccd-4549-977a-2167f8f10879"], "tenantId": "00a93a69-204b-4bcf-8521-eaa11d569171", "consumedAt": "2026-02-19T06:01:49.094Z", "quotationNumber": "QT-1771480876094"}	2026-02-19 06:01:31.427	2026-02-19 06:01:49.094	\N	\N	\N	f	f
31ab019d-485b-4a95-a29a-9e38bd10562b	QT-1771645050101	sathya steels	sathya@gmail.com	9876287632	5999.000000000000000000000000000000	1079.820000000000000000000000000000	7078.820000000000000000000000000000	\N	\N	upi://pay?pa=merchant@upi&pn=VMark%20Ledger&am=7078.82&cu=INR&tn=Payment%20for%20QT-1771645050101	\N	PENDING	\N	\N	\N	\N	{"type": "TENANT_ONBOARDING", "gstin": "33AAACH7409R1Z8", "planId": "3327433e-4418-4704-b7af-779e5923fd58", "region": "RURAL", "addOnIds": []}	2026-02-21 03:37:34.528	2026-02-21 03:37:34.528	\N	\N	\N	f	f
\.


--
-- Data for Name: Payout; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Payout" (id, "salesId", amount, status, "transactionRef", "requestedAt", "processedAt") FROM stdin;
edf8cd83-7002-48d8-ae2b-49ae58351801	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	799.900000000000000000000000000000	PROCESSED	\N	2026-02-18 19:48:45.682	2026-02-18 19:48:45.682
352a608a-c27e-4c16-a731-b75ee3689d9e	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	349.900000000000000000000000000000	REQUESTED	\N	2026-02-19 02:40:51.122	\N
\.


--
-- Data for Name: PincodeMaster; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PincodeMaster" (id, pincode, "circleName", "regionName", "divisionName", "officeName", "officeType", "deliveryStatus", district, "stateName", "gstStateCode", latitude, longitude, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Plan; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Plan" (id, name, description, config, "createdAt", "updatedAt", "branchLimit", "invoiceLimit", "isActive", "monthlyPrice", "trialDays", "userLimit", "yearlyPrice") FROM stdin;
2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	Standard	Advanced Inventory & Management	\N	2026-02-17 07:47:26.029	2026-02-17 08:29:16.323	1	2000	t	349.000000000000000000000000000000	14	2	3499.000000000000000000000000000000
3327433e-4418-4704-b7af-779e5923fd58	Professional	Scaling Business & Cloud Integration	\N	2026-02-17 07:47:35.472	2026-02-17 08:29:24.136	2	10000	t	599.000000000000000000000000000000	14	3	5999.000000000000000000000000000000
e34f0814-8745-40f4-b0a0-0d91adc7fc0d	Enterprise	All-inclusive Enterprise Solution	\N	2026-02-17 07:47:48.607	2026-02-17 08:29:35.458	3	999999	t	799.000000000000000000000000000000	14	5	7999.000000000000000000000000000000
06aaad10-34a6-4e73-b3be-5d09f9c43de7	Starter	GST Compliant Billing for Small Shops	\N	2026-02-17 07:47:17.776	2026-02-17 10:47:59.516	1	500	t	199.000000000000000000000000000000	14	1	1999.000000000000000000000000000000
16ab2f83-d0b7-48ba-b53e-57f3592017e4	Trial	System trial plan	\N	2026-02-18 08:22:34.822	2026-02-18 08:22:34.822	20	100	t	0.000000000000000000000000000000	7	50	0.000000000000000000000000000000
\.


--
-- Data for Name: PlanFeature; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PlanFeature" (id, "planId", "featureKey", "isEnabled") FROM stdin;
18454cde-1ecd-44aa-9ccf-0b344523d111	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	batch_expiry	t
0a854fde-acb3-4fec-ac67-bd363917bcf8	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	stock_adjustments	t
c1b570bc-19a6-40c0-89a6-0a786e2c3aeb	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	advanced_reports	t
4da03fb7-704d-4080-8bc3-1932b095105a	3327433e-4418-4704-b7af-779e5923fd58	billing	t
5a49f209-d71e-48ec-b557-85b0280a8628	3327433e-4418-4704-b7af-779e5923fd58	quotation	t
acdd0ed5-370d-46aa-bf90-e79b820c0074	3327433e-4418-4704-b7af-779e5923fd58	basic_customer	t
2c9a047c-2df6-493a-ad2e-0696ca839e67	3327433e-4418-4704-b7af-779e5923fd58	expense_management	t
d326a32a-20c7-431d-a901-24423f28d0a9	3327433e-4418-4704-b7af-779e5923fd58	advanced_inventory	t
733a3c6a-6bba-442c-a41b-d7160f01dc32	3327433e-4418-4704-b7af-779e5923fd58	advanced_purchase	t
0baac9b4-96a4-4e40-9202-1c79160a7a66	3327433e-4418-4704-b7af-779e5923fd58	advanced_supplier	t
ea2cf2a5-46fb-4f21-80c6-99d62c9531ac	3327433e-4418-4704-b7af-779e5923fd58	advanced_reports	t
14430f78-cb8a-4c06-9112-960302d72128	3327433e-4418-4704-b7af-779e5923fd58	batch_expiry	t
6b917dbd-f969-4788-989a-ef9ee3c60ca8	3327433e-4418-4704-b7af-779e5923fd58	stock_adjustments	t
9011c292-f044-4367-88b4-616abf5498bf	3327433e-4418-4704-b7af-779e5923fd58	cloud_backup	t
e7e63acc-829b-4106-bc80-5371890cff48	3327433e-4418-4704-b7af-779e5923fd58	tally_export	t
7883ec73-626d-4b00-ab81-9ad488883cdb	3327433e-4418-4704-b7af-779e5923fd58	whatsapp_api	t
74db7c4f-72d0-4341-83b6-7af83d3d4929	3327433e-4418-4704-b7af-779e5923fd58	whatsapp_reminders	t
cf743c16-f948-4dc5-a3e5-c5a034c788ca	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	billing	t
3ef9e33b-e5ef-4d30-98d3-c572a2f19a7b	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	quotation	t
dc21c68a-6773-4544-a34c-9cc12384aac5	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	basic_customer	t
b31222b8-89f4-43c8-ae41-c89266a9676b	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	expense_management	t
6a2a3643-ea88-48b0-bc87-df547eb14a4d	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	advanced_inventory	t
d641bfb5-aee7-4ba4-a4c0-acb88b7576a4	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	advanced_purchase	t
5dfca573-a1ec-45c8-9400-f848b39bffc8	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	advanced_supplier	t
2d47ab44-c0cb-46e1-bb59-413727d88697	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	advanced_reports	t
f8911541-182a-4617-9982-1bf6989bc31a	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	batch_expiry	t
a37e3815-3c7d-476f-92ad-a747f90a2253	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	stock_adjustments	t
2adbe2cb-744b-48ee-90c7-be973d73f01a	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	cloud_backup	t
32f965a7-d765-4913-abfb-91d1ad086819	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	tally_export	t
734f95b0-bbbd-4ee6-ade2-4eb0a109d7cf	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	whatsapp_api	t
371e93ca-e060-400e-b4ff-a02cd4604138	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	whatsapp_reminders	t
9e8cdfeb-b9e8-4797-b0d9-f030989b6395	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	quote_to_invoice	t
e87f9a48-2510-4b77-adbc-7b7332bb4d4b	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	e_invoice	t
bec4ae73-caa1-46b8-b39d-47e8225b75dd	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	e_way_bill	t
7d50422c-ff57-4a7e-8649-a97dad781aa2	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	priority_support	t
082cde34-92a2-4ac0-be05-1817c6c08dc6	06aaad10-34a6-4e73-b3be-5d09f9c43de7	billing	t
589db888-96dc-4442-8df5-29df47a9f236	06aaad10-34a6-4e73-b3be-5d09f9c43de7	quotation	t
3cd83847-98c4-45d9-8be7-4e0513569f89	06aaad10-34a6-4e73-b3be-5d09f9c43de7	basic_inventory	t
0458e18e-6696-4fda-ad6d-5ed935d2d46f	06aaad10-34a6-4e73-b3be-5d09f9c43de7	basic_purchase	t
f5dcad8a-273d-451f-8bde-3445fc7d9663	06aaad10-34a6-4e73-b3be-5d09f9c43de7	basic_supplier	t
5e7f8980-12c1-44d7-abaa-6dda07db130c	06aaad10-34a6-4e73-b3be-5d09f9c43de7	basic_customer	t
51a60d4a-8363-4f63-b370-4d8f30e19db4	06aaad10-34a6-4e73-b3be-5d09f9c43de7	expense_management	t
1c4c1105-318a-4788-88cb-a56b19344013	06aaad10-34a6-4e73-b3be-5d09f9c43de7	basic_reports	t
9907dbf4-ad35-41f5-8b9d-3c2de0b9ae90	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	billing	t
7d207a92-29d5-4410-abc7-aca4594caed1	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	quotation	t
293e485a-0bdd-44d4-843c-2d2b9e9641ad	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	basic_customer	t
18c2b872-3652-41ef-a2f6-490c5d06b96c	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	expense_management	t
e668d4d9-fc8f-46df-833f-d25a0def0a2f	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	advanced_inventory	t
f76291f1-c6e4-43bf-b748-b2fde98735df	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	advanced_supplier	t
\.


--
-- Data for Name: PlanPricing; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PlanPricing" (id, "planId", region, price, "interval") FROM stdin;
\.


--
-- Data for Name: PlatformSetting; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PlatformSetting" (id, scope, section, data, "createdAt", "updatedAt", "updatedById") FROM stdin;
c85cd5ef-99f5-4744-9354-fc8b6c342e3b	ADMIN	general	{"currency": "INR (₹)", "timezone": "Asia/Kolkata (IST)", "platformName": "VM BillX", "supportEmail": "admin@vmbilllx.com", "maintenanceMode": false}	2026-02-17 19:09:04.188	2026-02-17 19:12:43.723	a67ee2dc-8a74-4baa-a573-529c36db1294
1d24f2e4-b77b-4177-a496-c6c0df32f766	ADMIN	features	{"gst": true, "pos": false, "loyalty": false, "whatsapp": true, "inventory": true}	2026-02-17 19:13:24.539	2026-02-17 19:13:24.539	a67ee2dc-8a74-4baa-a573-529c36db1294
97cd34c8-0044-40ab-a730-dc076d404c68	ADMIN	admin-controls	{"readOnlyMode": false, "allowPlanEdits": true, "enforceAdmin2FA": false, "allowTenantSignup": true, "enableAuditLogging": true, "enableFeatureFlags": false, "allowSalesOnboarding": true, "requireStrongPassword": true, "enableCommissionEngine": true, "enableReminderAutomation": false}	2026-02-17 19:34:08.817	2026-02-17 19:42:47.975	e8b98f70-5d64-4ede-91a7-b10c94e4daf2
\.


--
-- Data for Name: Purchase; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Purchase" (id, "tenantId", "supplierId", "invoiceNo", date, "dueDate", status, "paymentMode", "paymentRef", subtotal, "taxAmount", cgst, sgst, igst, rounding, "totalAmount", "paidAmount", "balanceDue", notes, "attachmentUrl", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: PurchaseItem; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PurchaseItem" (id, "purchaseId", "itemId", name, "hsnCode", qty, "unitPrice", "taxRate", "taxAmount", total) FROM stdin;
\.


--
-- Data for Name: PurchasePayment; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."PurchasePayment" (id, "purchaseId", amount, date, mode, reference, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: RemovedSalesExecutive; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."RemovedSalesExecutive" (id, "originalId", "userId", name, email, phone, "totalEarnings", "pendingPayout", "totalActivations", "totalCommissions", "removedAt", "removedBy", "removalReason", "activationsData", "commissionsData", "payoutsData", "createdAt", "passwordHash") FROM stdin;
\.


--
-- Data for Name: SACMaster; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."SACMaster" (id, code, description, "gstRate", type, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: SalesActivation; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."SalesActivation" (id, "salesId", "tenantId", "activatedAt", status) FROM stdin;
856a250d-0d39-4450-b6db-2f8d0ba9cc23	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	f99a9763-6671-43a2-9dc5-45ef98e84483	2026-02-18 02:55:16.528	COMPLETED
7c94f9d3-9a4d-44b4-a594-75025e0a2da8	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	4879dc97-bef5-4bad-8178-9882a796460d	2026-02-18 05:39:54.872	COMPLETED
56d67b95-e9b3-4ec4-b3d5-0e85afe0a391	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	2026-02-18 10:52:13.413	COMPLETED
47a8719f-6f2e-49e5-8a8b-fed07ff723bf	4e7627a2-e99b-4d06-b755-c171f11d3251	225c9d12-c10a-45b4-8ee4-2774c79077d6	2026-02-19 05:28:02.332	COMPLETED
9f761738-2e0d-4c5b-90ff-0d4a981f07c0	4e7627a2-e99b-4d06-b755-c171f11d3251	b0c0d08b-2089-4840-8b73-cd4ae34bc4de	2026-02-19 05:36:18.13	COMPLETED
c659b060-298b-4edd-865b-fe0db9c57647	9be09ca7-b84e-43d3-b389-7b730714ba65	41aa903f-5fca-4b46-921f-dbfb55740803	2026-02-19 05:44:33.353	COMPLETED
5fb7f74e-f1dd-471f-88c4-7d257f7b11c7	9be09ca7-b84e-43d3-b389-7b730714ba65	bd5f4200-8ff4-4d14-a7ab-7554b9c3457f	2026-02-19 05:50:19.226	COMPLETED
bdd8e75d-067c-4021-99b2-f1e073352b47	a0ae517f-02f3-472c-a1a5-506b1eeceba2	974fdac4-f677-48e4-9685-d88e44acbd57	2026-02-19 05:56:53.68	COMPLETED
927219e2-fa3a-46b1-850f-6ca140db8d18	a0ae517f-02f3-472c-a1a5-506b1eeceba2	00a93a69-204b-4bcf-8521-eaa11d569171	2026-02-19 06:01:48.063	COMPLETED
\.


--
-- Data for Name: SalesCommissionRule; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."SalesCommissionRule" (id, "salesId", action, amount, "isActive", "createdAt", "updatedAt", "calcType") FROM stdin;
9dd27cb4-2c43-4a42-abf7-9ec6eb6bc863	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	ACTIVATION	10.000000000000000000000000000000	t	2026-02-17 13:55:23.046	2026-02-17 17:01:19.404	PERCENTAGE
68cd3640-6851-4419-9727-77c4a3e60487	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	RENEWAL	8.000000000000000000000000000000	t	2026-02-17 13:58:08.055	2026-02-17 17:01:39.822	PERCENTAGE
6fa899af-1cb3-43c5-b999-59088034cbc7	4e7627a2-e99b-4d06-b755-c171f11d3251	ACTIVATION	10.000000000000000000000000000000	t	2026-02-19 06:25:45.044	2026-02-19 06:25:45.044	PERCENTAGE
14c0b3ae-3399-42dd-8699-c365b260a310	4e7627a2-e99b-4d06-b755-c171f11d3251	RENEWAL	10.000000000000000000000000000000	t	2026-02-19 06:26:41.056	2026-02-19 06:26:41.056	PERCENTAGE
a823ff80-f6ce-46e2-bb7f-5f9435e70ae9	9be09ca7-b84e-43d3-b389-7b730714ba65	ACTIVATION	10.000000000000000000000000000000	t	2026-02-19 09:20:41.33	2026-02-19 09:20:41.33	PERCENTAGE
160e487f-67b9-4af2-8190-7dd0f839c773	a0ae517f-02f3-472c-a1a5-506b1eeceba2	ACTIVATION	10.000000000000000000000000000000	t	2026-02-19 09:21:21.177	2026-02-19 09:21:21.177	PERCENTAGE
\.


--
-- Data for Name: SalesExecutive; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."SalesExecutive" (id, "userId", name, "totalEarnings", "pendingPayout", "createdAt", "updatedAt", "inactivatedAt", "inactivatedBy", "inactiveReason", status, location, "profileImage", state, street, pincode, "activeTenantsCount", "canOnboardTenants", department, designation, "employeeId", "forcePassChange", "totalTenantsOnboarded", email, phone, locality) FROM stdin;
c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	balamurugan	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-17 12:12:58.677	2026-02-17 19:21:42.424	\N	\N	suspend	ACTIVE	KANCHIPURAM		TAMIL NADU	119, ilango adigal street	\N	0	t	\N	\N	\N	f	0	bala@gmail.com	9003112971	\N
4e7627a2-e99b-4d06-b755-c171f11d3251	bfa4a2e4-3f42-4eba-8dc5-64842ca46542	vijaya krishnan .s	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-19 04:47:00.505	2026-02-19 04:47:00.505	\N	\N	\N	ACTIVE	TUTICORIN		TAMIL NADU	4/43 soutth street nainarpuram thoothukudi	\N	0	t	\N	\N	\N	f	0	krishna046@gmail.com	9852398562	Nainapuram
9be09ca7-b84e-43d3-b389-7b730714ba65	da3d61dd-9a33-42eb-9535-81980861e324	Raj Kamal	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-19 04:53:32.923	2026-02-19 04:53:32.923	\N	\N	\N	ACTIVE	DINDIGUL		TAMIL NADU	4/45 Gandhi nagar main road  dindigul	\N	0	t	\N	\N	\N	f	0	raj234@gmail.com	9876543210	Reddiapatti
a0ae517f-02f3-472c-a1a5-506b1eeceba2	91f47c69-bf11-4df9-bad6-aa77017c39b2	Surya varshan	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-19 04:57:13.07	2026-02-19 04:57:13.07	\N	\N	\N	ACTIVE	COIMBATORE		TAMIL NADU	4/67 north street  near cotton mill tirupur	\N	0	t	\N	\N	\N	f	0	varsha345@gmail.com	9865473825	Tirupur
2a2de7cd-3957-4f09-925b-1e63761e3e8d	0e7acaa0-8082-4d09-be63-6acf7f6ebcea	Naveen perumal	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-19 05:01:08.392	2026-02-19 05:01:08.392	\N	\N	\N	ACTIVE	COIMBATORE		TAMIL NADU	3/154near gandhipuram busstand coimbatore	\N	0	t	\N	\N	\N	f	0	naveen456@gmail.com	8764353245	Gandhinagar (Coimbatore)
4eb82f42-0d0e-4f45-ae41-b8df6e6f501b	c2eba27f-99ec-4b23-afbe-c12903e2e292	saravana kumar	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-19 05:05:23.254	2026-02-19 05:05:23.254	\N	\N	\N	ACTIVE	ARIYALUR		TAMIL NADU	4/43 north street  near nehru park ariyalur	\N	0	t	\N	\N	\N	f	0	kumar134@gmail.com	6324531870	Andimadam
8d03bd7b-8735-4aba-8063-c21d6b27a2f8	d779f7c4-159d-4fa6-8e3e-da4fe8e951e1	murugesh perumal	0.000000000000000000000000000000	0.000000000000000000000000000000	2026-02-19 05:09:35.399	2026-02-19 05:09:35.399	\N	\N	\N	ACTIVE	KANCHIPURAM		TAMIL NADU	2/143 west street state bank colony alandur	\N	0	t	\N	\N	\N	f	0	murugesh543@gmail.com	6318456930	Alandur(Reopened W.E.F.6.6.05)
\.


--
-- Data for Name: State; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."State" (id, name, code, "gstCode", "createdAt", "updatedAt") FROM stdin;
7f9728a4-0977-4ced-880c-c5d923abfb4b	Andhra Pradesh	AP	37	2026-02-21 06:48:34.919	2026-02-21 06:48:34.919
e7949d3b-375e-4492-8bdc-9030b11e1893	Arunachal Pradesh	AR	12	2026-02-21 06:48:36.407	2026-02-21 06:48:36.407
11200cc4-ac62-43a8-8549-dafa99368135	Assam	AS	18	2026-02-21 06:48:37.952	2026-02-21 06:48:37.952
412a00d7-ba5c-49dd-85d9-51718f27745d	Bihar	BR	10	2026-02-21 06:48:39.489	2026-02-21 06:48:39.489
582e5533-4ae8-4b4f-b8fc-12cd2620cd13	Chhattisgarh	CG	22	2026-02-21 06:48:40.834	2026-02-21 06:48:40.834
485d5097-5223-4610-b318-5487ba743d2d	Goa	GA	30	2026-02-21 06:48:42.173	2026-02-21 06:48:42.173
ef7c16c0-f46d-4a1f-b2d1-9d1b18643630	Gujarat	GJ	24	2026-02-21 06:48:43.647	2026-02-21 06:48:43.647
a29859cf-9b86-48ce-a779-9bc470282329	Haryana	HR	06	2026-02-21 06:48:45.031	2026-02-21 06:48:45.031
7ea7ee3a-d5ec-45ea-8775-7d5117036a98	Himachal Pradesh	HP	02	2026-02-21 06:48:46.364	2026-02-21 06:48:46.364
6dbfdf8a-7115-4996-8026-0a031ee8bffe	Jharkhand	JH	20	2026-02-21 06:48:47.888	2026-02-21 06:48:47.888
ddd146c1-8c86-4643-ae40-48d0f02305a8	Karnataka	KA	29	2026-02-21 06:48:49.234	2026-02-21 06:48:49.234
6478571b-5fc2-4ecd-b722-67211ab5bfb6	Kerala	KL	32	2026-02-21 06:48:50.795	2026-02-21 06:48:50.795
804d584a-8f11-48e1-b527-557a1b710ec0	Madhya Pradesh	MP	23	2026-02-21 06:48:52.132	2026-02-21 06:48:52.132
dd2e7cde-6c58-4fcf-a08b-a721db01e8ba	Maharashtra	MH	27	2026-02-21 06:48:53.561	2026-02-21 06:48:53.561
58eed242-7250-4f8b-b4d4-b91de2c0e1ca	Manipur	MN	14	2026-02-21 06:48:55.013	2026-02-21 06:48:55.013
6e86fe58-65a2-47a4-a967-8ba9b417182e	Meghalaya	ML	17	2026-02-21 06:48:56.569	2026-02-21 06:48:56.569
09f2d77f-bcca-42f6-869f-6147b9e4d398	Mizoram	MZ	15	2026-02-21 06:48:57.987	2026-02-21 06:48:57.987
970c75e9-5d26-481e-a975-11cea51d3f5a	Nagaland	NL	13	2026-02-21 06:48:59.355	2026-02-21 06:48:59.355
6ce702e9-8f87-4109-9f5a-14f0e20ee69d	Odisha	OR	21	2026-02-21 06:49:00.803	2026-02-21 06:49:00.803
4051ec73-100a-44f6-be96-07c332926272	Punjab	PB	03	2026-02-21 06:49:02.187	2026-02-21 06:49:02.187
31280403-7d73-4071-b8df-dc17d27b4e92	Rajasthan	RJ	08	2026-02-21 06:49:03.521	2026-02-21 06:49:03.521
319bc3d9-1280-4ea8-a3b0-4042380b06c3	Sikkim	SK	11	2026-02-21 06:49:04.949	2026-02-21 06:49:04.949
2b967205-36fd-4abb-887c-b81ff4470404	Tamil Nadu	TN	33	2026-02-21 06:49:06.431	2026-02-21 06:49:06.431
c67b09c7-1be5-44ee-8fbe-624539ff89e1	Telangana	TG	36	2026-02-21 06:49:07.859	2026-02-21 06:49:07.859
7a277a4b-9de0-48b3-be33-97320da5537d	Tripura	TR	16	2026-02-21 06:49:09.2	2026-02-21 06:49:09.2
f53731a4-e3a1-4d53-918d-afe1988afcfa	Uttar Pradesh	UP	09	2026-02-21 06:49:10.572	2026-02-21 06:49:10.572
83fdb00b-8f06-4e02-8d87-8769fbb40c61	Uttarakhand	UK	05	2026-02-21 06:49:11.972	2026-02-21 06:49:11.972
2225eb8e-80a5-4648-9169-c6684ab8e823	West Bengal	WB	19	2026-02-21 06:49:13.342	2026-02-21 06:49:13.342
1f50b09a-57c9-4e66-8d0b-2aba78ac97a4	Andaman and Nicobar Islands	AN	35	2026-02-21 06:49:14.815	2026-02-21 06:49:14.815
24e3419a-dc63-41aa-859f-2d1f615944cd	Chandigarh	CH	04	2026-02-21 06:49:16.155	2026-02-21 06:49:16.155
67812f29-6119-4b48-9994-855bda55ae75	Dadra and Nagar Haveli and Daman and Diu	DH	26	2026-02-21 06:49:17.584	2026-02-21 06:49:17.584
22ae85af-614e-4b9c-a543-61d4e764ab78	Delhi	DL	07	2026-02-21 06:49:19.256	2026-02-21 06:49:19.256
adf469ce-65c5-4445-91b8-8523856786a9	Jammu and Kashmir	JK	01	2026-02-21 06:49:20.826	2026-02-21 06:49:20.826
3b7925c9-da42-4588-8a03-1e5ee7ce3da5	Ladakh	LA	38	2026-02-21 06:49:22.498	2026-02-21 06:49:22.498
becf0c68-5041-4ccf-8e4e-33f1a7b04414	Lakshadweep	LD	31	2026-02-21 06:49:23.877	2026-02-21 06:49:23.877
8af62801-3d3c-42a9-a12f-a623729a62c6	Puducherry	PY	34	2026-02-21 06:49:25.256	2026-02-21 06:49:25.256
\.


--
-- Data for Name: StockAdjustment; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."StockAdjustment" (id, "tenantId", "itemId", type, quantity, reason, "referenceNo", "adjustedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: Subscription; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Subscription" (id, "tenantId", "planId", status, "startDate", "endDate", "createdAt", "updatedAt", region, "gstInclusive", "amountPaid", "autoRenew", "paymentMethod", "paymentStatus", "transactionId", "billingCycle", "razorpaySubscriptionId") FROM stdin;
5af4a831-b51f-4fee-8c51-b6e4fe6987e4	ba47e362-f6ae-48df-a4d3-b0384d23e514	16ab2f83-d0b7-48ba-b53e-57f3592017e4	TRIAL	2026-02-17 08:26:36.141	2027-02-17 08:26:36.141	2026-02-17 08:26:36.143	2026-02-18 08:22:35.867	RURAL	f	0.000000000000000000000000000000	f	\N	PENDING	\N	YEARLY	\N
e5171508-4881-41da-b444-f665fc390906	4879dc97-bef5-4bad-8178-9882a796460d	16ab2f83-d0b7-48ba-b53e-57f3592017e4	TRIAL	2026-02-18 05:39:55.132	2026-02-25 05:39:55.132	2026-02-18 05:39:55.134	2026-02-18 08:22:36.523	RURAL	f	0.000000000000000000000000000000	f	\N	PENDING	\N	\N	\N
a96e3e4c-590e-4212-a776-db5ef2827da8	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	e34f0814-8745-40f4-b0a0-0d91adc7fc0d	ACTIVE	2026-02-18 10:52:13.71	2027-02-18 10:52:13.71	2026-02-18 10:52:14.123	2026-02-18 10:52:14.123	RURAL	f	9438.820000000000000000000000000000	f	\N	PAID	\N	\N	\N
d41676cb-9cbb-4344-9695-f12eeb1758ce	f99a9763-6671-43a2-9dc5-45ef98e84483	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	ACTIVE	2026-02-18 02:55:16.817	2027-02-18 02:55:16.817	2026-02-18 02:55:16.818	2026-02-18 18:42:10.485	RURAL	f	4128.820000000000000000000000000000	f	UPI	PAID	\N	\N	\N
ea5a8031-c952-45a4-a0c4-5151ab4ff819	225c9d12-c10a-45b4-8ee4-2774c79077d6	3327433e-4418-4704-b7af-779e5923fd58	ACTIVE	2026-02-19 05:28:02.624	2027-02-19 05:28:02.624	2026-02-19 05:28:02.94	2026-02-19 05:28:02.94	RURAL	f	8021.639999999999000000000000000000	f	\N	PAID	\N	\N	\N
883edd89-7c86-4192-9e31-92b241d1e097	b0c0d08b-2089-4840-8b73-cd4ae34bc4de	06aaad10-34a6-4e73-b3be-5d09f9c43de7	ACTIVE	2026-02-19 05:36:18.438	2027-02-19 05:36:18.438	2026-02-19 05:36:18.723	2026-02-19 05:36:18.723	RURAL	f	3301.640000000000000000000000000000	f	\N	PAID	\N	\N	\N
b36f5f64-fdb4-4b9a-87e9-542ac57bd51e	41aa903f-5fca-4b46-921f-dbfb55740803	3327433e-4418-4704-b7af-779e5923fd58	ACTIVE	2026-02-19 05:44:33.641	2027-02-19 05:44:33.641	2026-02-19 05:44:33.962	2026-02-19 05:44:33.962	RURAL	f	8847.639999999999000000000000000000	f	\N	PAID	\N	\N	\N
221e74a4-4a76-4916-8d81-665b7ba3eea5	bd5f4200-8ff4-4d14-a7ab-7554b9c3457f	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	ACTIVE	2026-02-19 05:50:19.507	2027-02-19 05:50:19.507	2026-02-19 05:50:19.814	2026-02-19 05:50:19.814	RURAL	f	5071.640000000000000000000000000000	f	\N	PAID	\N	\N	\N
91ff9ed1-264b-4f26-8bb6-244986d4223a	974fdac4-f677-48e4-9685-d88e44acbd57	2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9	ACTIVE	2026-02-19 05:56:53.978	2027-02-19 05:56:53.978	2026-02-19 05:56:54.267	2026-02-19 05:56:54.267	RURAL	f	4717.640000000000000000000000000000	f	\N	PAID	\N	\N	\N
536243f3-f7af-4f50-b99d-d8f3a88e3a6d	00a93a69-204b-4bcf-8521-eaa11d569171	3327433e-4418-4704-b7af-779e5923fd58	ACTIVE	2026-02-19 06:01:48.384	2027-02-19 06:01:48.384	2026-02-19 06:01:48.71	2026-02-19 06:01:48.71	RURAL	f	7667.639999999999000000000000000000	f	\N	PAID	\N	\N	\N
\.


--
-- Data for Name: SubscriptionAddOn; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."SubscriptionAddOn" (id, "subscriptionId", "addOnId", "priceAtSubscription") FROM stdin;
556f1206-1894-4018-aecf-174bbd813dc8	ea5a8031-c952-45a4-a0c4-5151ab4ff819	09d37cad-9a13-45e8-81bf-897ad10d66f6	0.000000000000000000000000000000
21cd5630-d3ee-40bd-9a12-9e1ed15007fb	883edd89-7c86-4192-9e31-92b241d1e097	2d54b80c-f78b-4ad7-9351-c82308939b3f	0.000000000000000000000000000000
da8bb960-0ac9-4072-8612-e469b26503b8	b36f5f64-fdb4-4b9a-87e9-542ac57bd51e	25b10cb3-a8fb-48ce-805e-fe405df08216	0.000000000000000000000000000000
6c269182-14ba-4c58-bb12-5f5766dcfd7d	221e74a4-4a76-4916-8d81-665b7ba3eea5	09d37cad-9a13-45e8-81bf-897ad10d66f6	0.000000000000000000000000000000
d634219d-7196-43be-862e-8fd32f31e1ec	91ff9ed1-264b-4f26-8bb6-244986d4223a	31bb8474-2b86-437a-bd4e-a10efd53870e	0.000000000000000000000000000000
3a6cc0e5-7b4f-4d0b-8cb5-8c7a3f2f0f23	536243f3-f7af-4f50-b99d-d8f3a88e3a6d	4b2222c3-fccd-4549-977a-2167f8f10879	0.000000000000000000000000000000
\.


--
-- Data for Name: SubscriptionAuditLog; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."SubscriptionAuditLog" (id, "tenantId", "actionType", "previousPlanId", "newPlanId", "performedBy", "timestamp", metadata) FROM stdin;
\.


--
-- Data for Name: Supplier; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Supplier" (id, "tenantId", name, phone, email, gstin, address, "createdAt", "updatedAt", "accountNumber", "bankName", "contactPerson", "ifscCode", "isActive", pan, "paymentDays", "stateCode", "stateName") FROM stdin;
96efc4da-c3ba-424d-a7b2-8130e4df59d3	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	National Steels	9840012345	accounts@nationalsteels.com	33AAACN1234F1Z5	Industrial Estate, Industrial Estate, Ambattur, Chennai, 33, 600058	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	123456789012	HDFC Bank	Ramesh Kumar	HDFC0001234	t	AAACN1234F	30	33	Tamil Nadu
db0b7e02-c979-4271-b9c3-af3e541a9a75	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Global Electronics	9123400000	sales@globalelectronics.com	27AABCG5678K1Z2	MIDC Phase 1, MIDC Phase 1, Mumbai, 27, 400093	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	234567890123	ICICI Bank	Anita Shah	ICIC0005678	t	AABCG5678K	45	27	Maharashtra
697e1fb6-0639-4d1a-9bb9-71fc1e2f33a0	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Sri Textiles	9988771122	info@sritextiles.com	29AACCS2345L1Z9	Textile Market, Textile Market, Bangalore, 29, 560002	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	345678901234	SBI	Manoj Rao	SBIN0001234	t	AACCS2345L	30	29	Karnataka
e6488fb6-7719-4ced-8517-61b9bc595738	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Western Chemicals	9090912345	accounts@westernchem.com	24AAACW4321P1Z7	GIDC Industrial Area, GIDC Industrial Area, Ahmedabad, 24, 382445	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	456789012345	Axis Bank	Ketan Patel	UTIB0005678	t	AAACW4321P	60	24	Gujarat
1293f89d-fdd9-4712-bc49-43252d483efd	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Metro Packaging	9876501234	sales@metropackaging.com	07AAACM7890Q1Z3	Okhla Phase 2, Okhla Phase 2, New Delhi, 07, 110020	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	567890123456	Punjab National Bank	Deepak Mehta	PUNB0004567	t	AAACM7890Q	30	07	Delhi
7ca652b4-a86a-446a-9a00-338a206a1af8	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Kerala Timber	9898900000	contact@keralatimber.com	32AAECK6789D1Z4	Timber Yard, Timber Yard, Kochi, 32, 682011	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	678901234567	Federal Bank	Joseph Varghese	FDRL0001234	t	AAECK6789D	45	32	Kerala
88c0049e-0f13-434b-b0ed-89976ef87966	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Hyderabad Motors	9000011111	info@hydmotors.com	36AACCH3456H1Z8	Auto Nagar, Auto Nagar, Hyderabad, 36, 500070	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	789012345678	Canara Bank	Ravi Teja	CNRB0009876	t	AACCH3456H	30	36	Telangana
c9374755-c701-4b3a-9389-e3c3fc3c34ef	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Eastern Pharma	9888812345	accounts@easternpharma.com	19AACCE9988K1Z6	Salt Lake, Salt Lake, Kolkata, 19, 700091	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	890123456789	Bank of Baroda	Subhajit Ghosh	BARB0KOLKAT	t	AACCE9988K	60	19	West Bengal
9421ff56-79a7-431c-be34-729233fcebe2	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Goa Beverages	9777712345	sales@goabeverages.com	30AACCG7788M1Z2	Industrial Estate, Industrial Estate, Ponda, 30, 403401	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	901234567890	Yes Bank	Naveen Pai	YESB0001234	t	AACCG7788M	30	30	Goa
19385d2e-2c0c-49b9-96af-5c9aadbd3b60	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	MP Machinery	9666612345	info@mpmachinery.com	23AACCM5566N1Z1	Govindpura, Govindpura, Bhopal, 23, 462023	2026-02-19 09:09:59.066	2026-02-19 09:09:59.066	112233445566	Union Bank	Mohan Singh	UBIN0007654	t	AACCM5566N	45	23	Madhya Pradesh
\.


--
-- Data for Name: Tenant; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Tenant" (id, name, "businessType", address, gstin, phone, "businessConfig", "createdAt", "updatedAt", city, state, "stateCode", street, "createdById", email, status, "canCreateInvoice", "isTrial", "onboardedAt", "onboardedBy", "onboardedById", "onboardingChoice", "trialEndDate", "trialExpired", "trialStartDate", locality, pincode) FROM stdin;
4879dc97-bef5-4bad-8178-9882a796460d	kamala stores	RETAIL	\N	33AAACC1206D1ZN	9003112976	{"onboardingStatus": "COMPLETED"}	2026-02-18 05:39:54.332	2026-02-21 07:54:09.106	TUTICORIN	TAMIL NADU	33	south street	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	kamala@gmail.com	ACTIVE	t	t	2026-02-18 05:39:54.332	SALES	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	TRIAL	2026-02-25 05:39:54.33	f	2026-02-18 05:39:54.33	Pudiyamputhur	000000
225c9d12-c10a-45b4-8ee4-2774c79077d6	ABC Traders	SERVICE	\N	33ABCDE1234F1Z5	9876543221	{"selectedPlanId": "3327433e-4418-4704-b7af-779e5923fd58", "onboardingStatus": "COMPLETED", "selectedPlanName": "Professional"}	2026-02-19 05:28:01.713	2026-02-21 07:54:09.851	AHMEDABAD	GUJARAT	24	3/345 jamal nagar ahmedabad	bfa4a2e4-3f42-4eba-8dc5-64842ca46542	raj@abctraders.com	ACTIVE	t	f	2026-02-19 05:28:01.713	SALES	4e7627a2-e99b-4d06-b755-c171f11d3251	SUBSCRIPTION	\N	f	\N	Kalupur Chakla	000000
b0c0d08b-2089-4840-8b73-cd4ae34bc4de	metro supplies	RETAIL	\N	27AABCD5678K1Z2	8745238627	{"selectedPlanId": "06aaad10-34a6-4e73-b3be-5d09f9c43de7", "onboardingStatus": "COMPLETED", "selectedPlanName": "Starter"}	2026-02-19 05:36:17.533	2026-02-21 07:54:10.57	AJMER	RAJASTHAN	08	no.3 ,bedkar sadar ,N C kelkar road amjer	bfa4a2e4-3f42-4eba-8dc5-64842ca46542	amit@metrosupplies.com	ACTIVE	t	f	2026-02-19 05:36:17.533	SALES	4e7627a2-e99b-4d06-b755-c171f11d3251	SUBSCRIPTION	\N	f	\N	Ashok Marg Ajmer	000000
f691c759-9a2a-454e-8c8c-24bd4e53fbe0	Reliance Trade Corporation	RETAIL	\N	33ARCPM0146L1ZZ	8015055666	{"gstMode": "inclusive", "gstRates": [0, 18], "paperSize": "thermal", "customCharges": [{"id": "custom-1771659769865-1", "name": "delivery charges", "amount": "100", "enabled": true, "gstRate": 18}], "defaultGstRate": 18, "deliveryCharge": "0", "handlingCharge": "0", "selectedPlanId": "e34f0814-8745-40f4-b0a0-0d91adc7fc0d", "onboardingStatus": "COMPLETED", "selectedPlanName": "Enterprise", "lowStockThreshold": "10"}	2026-02-18 10:52:12.79	2026-02-21 08:57:55.47	CHENNAI	TAMIL NADU	33	ekkaduthangal	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	shafeeq@gmail.com	ACTIVE	t	f	2026-02-18 10:52:12.79	SALES	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	SUBSCRIPTION	\N	f	\N	Ekkaduthangal	600001
41aa903f-5fca-4b46-921f-dbfb55740803	prime electronics	RETAIL	\N	36AACCP3456H1Z8	6452765907	{"selectedPlanId": "3327433e-4418-4704-b7af-779e5923fd58", "onboardingStatus": "COMPLETED", "selectedPlanName": "Professional"}	2026-02-19 05:44:32.739	2026-02-21 07:54:11.29	AJMER	RAJASTHAN	08	6-3-1086/2 2ndfloor,somajiguda rajasthan	da3d61dd-9a33-42eb-9535-81980861e324	arjun@primeelectronics.com	ACTIVE	t	f	2026-02-19 05:44:32.739	SALES	9be09ca7-b84e-43d3-b389-7b730714ba65	SUBSCRIPTION	\N	f	\N	Gujar Dharti Ajmer	000000
974fdac4-f677-48e4-9685-d88e44acbd57	Bright Pharma	PHARMACY	\N	30AACCB7788M1Z2	9865373537	{"selectedPlanId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "onboardingStatus": "COMPLETED", "selectedPlanName": "Standard"}	2026-02-19 05:56:52.982	2026-02-21 07:54:12.016	KURNOOL	ANDHRA PRADESH	37	1/6, bhagat singh marg ,connaught place ANDHRA PRADESH	91f47c69-bf11-4df9-bad6-aa77017c39b2	naveen@brightpharma.com	ACTIVE	t	f	2026-02-19 05:56:52.982	SALES	a0ae517f-02f3-472c-a1a5-506b1eeceba2	SUBSCRIPTION	\N	f	\N	Adoni-town	000000
bd5f4200-8ff4-4d14-a7ab-7554b9c3457f	Elite Textiles	RETAIL	\N	19AACCE1122K1Z6	6583462923	{"selectedPlanId": "2bc4f6f9-f15d-4f26-aa3a-1f7ad86489d9", "onboardingStatus": "COMPLETED", "selectedPlanName": "Standard"}	2026-02-19 05:50:18.605	2026-02-21 07:54:06.83	KURNOOL	ANDHRA PRADESH	37	B-54,shanti shopping center,mira road andharapradesh	da3d61dd-9a33-42eb-9535-81980861e324	subhajit@elite.com	ACTIVE	t	f	2026-02-19 05:50:18.605	SALES	9be09ca7-b84e-43d3-b389-7b730714ba65	SUBSCRIPTION	\N	f	\N	Adoni	000000
ba47e362-f6ae-48df-a4d3-b0384d23e514	Sample Store	\N	123 Main Street	29ABCDE1234F1Z5	9876543210	\N	2026-02-17 08:26:35.329	2026-02-21 07:54:07.556	Bangalore	Tamil Nadu	33	\N	\N	sample@store.com	REMOVED	t	t	2026-02-17 08:26:35.329	TENANT	\N	TRIAL	\N	f	\N	\N	000000
f99a9763-6671-43a2-9dc5-45ef98e84483	kamal stores	RETAIL	\N	33AAACC1206D1ZN	9003112973	{"onboardingStatus": "COMPLETED"}	2026-02-18 02:55:16.009	2026-02-21 07:54:08.384	KANCHIPURAM	TAMIL NADU	33	west street	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	kamal@gmail.com	ACTIVE	t	f	2026-02-18 02:55:16.009	SALES	c5037c1b-1cbf-4aeb-be5c-34c6ea62b3d9	SUBSCRIPTION	\N	f	\N	Pallikaranai	000000
00a93a69-204b-4bcf-8521-eaa11d569171	Royal Hardware	RETAIL	\N	32AAECR6789D1Z4	9844546377	{"selectedPlanId": "3327433e-4418-4704-b7af-779e5923fd58", "onboardingStatus": "COMPLETED", "selectedPlanName": "Professional"}	2026-02-19 06:01:47.349	2026-02-21 07:54:12.737	KOLKATA	WEST BENGAL	19	2a/4, hardware chowk,nit,beadon pura kolkata	91f47c69-bf11-4df9-bad6-aa77017c39b2	joseph@royalhardware.com	ACTIVE	t	f	2026-02-19 06:01:47.349	SALES	a0ae517f-02f3-472c-a1a5-506b1eeceba2	SUBSCRIPTION	\N	f	\N	Alipore Dist Board	000000
\.


--
-- Data for Name: TenantAddOn; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."TenantAddOn" (id, "tenantId", "addonId", quantity, "startDate", "expiryDate", status, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TenantMessagingConfig; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."TenantMessagingConfig" (id, "tenantId", "emailEnabled", "emailMode", "emailFromName", "emailFromAddress", "emailReplyTo", "emailSubjectPrefix", "emailWebhookUrl", "emailApiKeyEnc", "whatsappEnabled", "whatsappMode", "whatsappBusinessPhone", "whatsappPhoneNumberId", "whatsappWebhookUrl", "whatsappDefaultCountryCode", "whatsappTokenEnc", "updatedById", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TenantOverride; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."TenantOverride" (id, "tenantId", "userLimit", "branchLimit", "invoiceLimit", "overrideFeatures", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: UQCMaster; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."UQCMaster" (id, code, description, type, "createdAt", "updatedAt") FROM stdin;
79e27354-9105-46f8-b016-9a0ff532bc4c	BOX	BOX	Measure	2026-02-17 18:16:26.666	2026-02-17 18:49:13.811
7c08ffd6-ef95-423b-baf2-b273c8e01909	BTL	BOTTLES	Measure	2026-02-17 18:16:27.997	2026-02-17 18:49:15.132
181ca49d-6689-435f-a94e-60a273eeb544	BUN	BUNCHES	Measure	2026-02-17 18:16:29.315	2026-02-17 18:49:16.438
faef3620-328d-4396-8d7f-036dad1ad0e1	CAN	CANS	Measure	2026-02-17 18:16:30.605	2026-02-17 18:49:17.747
ddd90eb4-65aa-41be-bccb-5e0be27be477	CBM	CUBIC METER	Volume	2026-02-17 18:16:31.922	2026-02-17 18:49:19.2
fcd51aa3-b5be-4355-84c5-e90d95ae01ff	QTL	QUINTAL	Weight	2026-02-17 18:17:00.127	2026-02-17 18:49:47.242
3110fd11-314e-4b8e-af6d-5c99324ddd6e	ROL	ROLLS	Measure	2026-02-17 18:17:01.56	2026-02-17 18:49:48.562
67bc878a-0870-481e-a7ad-3d1ca47b6a31	SET	SETS	Measure	2026-02-17 18:17:02.883	2026-02-17 18:49:50.13
5f4a9367-d12b-4818-8602-40275b0c961f	SQF	SQUARE FEET	Area	2026-02-17 18:17:04.161	2026-02-17 18:49:51.439
43033900-a944-464e-8ae1-7758c73f47a6	SQM	SQUARE METERS	Area	2026-02-17 18:17:05.498	2026-02-17 18:49:52.756
61df23c3-6815-43dd-91f3-23ccd35bf4ac	SQY	SQUARE YARDS	Area	2026-02-17 18:17:06.913	2026-02-17 18:49:54.06
e2310745-6799-479d-b314-e232f014f53c	TBS	TABLETS	Measure	2026-02-17 18:17:08.232	2026-02-17 18:49:55.374
1fdf61b2-9b2c-4087-8f3d-4157d6a54fe1	TGM	TEN GROSS	Measure	2026-02-17 18:17:09.548	2026-02-17 18:49:56.694
3897b6ec-1198-4a85-8501-0316a33e93c3	THD	THOUSANDS	Measure	2026-02-17 18:17:10.981	2026-02-17 18:49:58.132
714c94dd-937e-4709-82ae-390ab5a26bd5	TON	TONNES	Weight	2026-02-17 18:17:12.308	2026-02-17 18:49:59.428
9196c323-e322-472f-805a-190659e84306	TUB	TUBES	Measure	2026-02-17 18:17:13.622	2026-02-17 18:50:00.745
9bf74fea-512e-4cb0-948b-5921f307dab0	UGS	US GALLONS	Volume	2026-02-17 18:17:14.901	2026-02-17 18:50:02.048
d686b5ee-1153-4a79-9092-4a1bda0dba07	UNT	UNITS	Measure	2026-02-17 18:17:16.233	2026-02-17 18:50:03.369
2d150fd4-0e95-405f-a22e-1ad44692540f	YDS	YARDS	Length	2026-02-17 18:50:04.815	2026-02-17 18:50:04.815
a3d81440-62fb-4a44-89ba-554195daf543	OTH	OTHERS	UQC	2026-02-17 18:17:18.978	2026-02-17 18:50:06.121
e4b99bec-43a8-469f-9c6d-86c9133b7e2c	CCM	CUBIC CENTIMETER	Volume	2026-02-17 18:16:33.203	2026-02-17 18:49:20.504
e50cb02a-cc6d-4ff7-b89d-5b574d462dc3	CMS	CENTIMETER	Length	2026-02-17 18:16:34.559	2026-02-17 18:49:21.818
754e4374-cc14-4f6f-8e71-d7b5f03c115b	CTN	CARTONS	Measure	2026-02-17 18:16:35.977	2026-02-17 18:49:23.119
46d8938b-7311-4a7c-8027-0c7682153b95	BAG	BAGS	Measure	2026-02-17 18:16:20.001	2026-02-17 18:49:07.269
4e0908c3-520c-49c4-bafc-007bb6f49712	BAL	BALE	Measure	2026-02-17 18:16:21.292	2026-02-17 18:49:08.57
06ed04fb-09c4-4f6f-a4cc-7ab3b2e50ad4	BDL	BUNDLES	Measure	2026-02-17 18:16:22.625	2026-02-17 18:49:09.89
f05440a2-1259-4777-aeff-497410f57634	BKL	BUCKLES	Measure	2026-02-17 18:16:23.949	2026-02-17 18:49:11.195
e5ae58ca-b2ea-4037-8079-d520f61a29a9	BOU	BILLIONS OF UNITS	Measure	2026-02-17 18:16:25.243	2026-02-17 18:49:12.511
47c5716c-20e1-4e27-b4df-0621ca3ff21e	DOZ	DOZEN	Measure	2026-02-17 18:16:37.288	2026-02-17 18:49:24.574
9069cefd-1db3-4c43-89ae-55ec8f4d0d4b	DRM	DRUM	Measure	2026-02-17 18:16:38.553	2026-02-17 18:49:25.882
9664e27a-bdcc-4c3f-9fa5-40d131d476e2	GGR	GREAT GROSS	Measure	2026-02-17 18:16:39.918	2026-02-17 18:49:27.189
c45af9c1-ae93-45ff-9bea-ae66a26a0baa	GMS	GRAMS	Weight	2026-02-17 18:16:41.215	2026-02-17 18:49:28.497
db6e2903-ec4b-432d-922f-3a719f147d92	GRS	GROSS	Measure	2026-02-17 18:16:42.508	2026-02-17 18:49:29.813
fa96a088-f11b-4ecd-a1c1-cc850418fcab	GYD	GROSS YARDS	Length	2026-02-17 18:16:44.114	2026-02-17 18:49:31.113
b92d7ef0-3f53-4c77-9e25-480b9132283a	KGS	KILOGRAMS	Weight	2026-02-17 18:16:45.412	2026-02-17 18:49:32.565
e23cf37a-4c2f-4590-a757-d45d838e1502	KLR	KILOLITER	Volume	2026-02-17 18:16:46.704	2026-02-17 18:49:34.005
7d77a424-53ab-4056-ad40-aeb86f65d393	LTR	LITRE	Volume	2026-02-17 18:16:47.993	2026-02-17 18:49:35.317
d667bf8c-80e4-4e8a-a74c-45c9579c1a6e	KME	KILOMETRE	Length	2026-02-17 18:16:49.356	2026-02-17 18:49:36.631
af3daa57-68aa-46f1-8ec8-3fd068186620	MLT	MILLILITRE	Volume	2026-02-17 18:16:50.817	2026-02-17 18:49:37.93
ade2f4ba-8459-4d91-986e-256e4a33aad7	MTR	METERS	Length	2026-02-17 18:16:52.128	2026-02-17 18:49:39.25
6992bf2a-1f1d-41c7-95d0-ffe0691b4bef	MTS	METRIC TONS	Weight	2026-02-17 18:16:53.436	2026-02-17 18:49:40.573
dfee2d41-f8c5-4dcc-99eb-7fa90e730b10	NOS	NUMBERS	Measure	2026-02-17 18:16:54.729	2026-02-17 18:49:42
f43b0a02-f5e7-4c28-9175-d1266e47dfaf	PAC	PACKS	Measure	2026-02-17 18:16:56.156	2026-02-17 18:49:43.319
e270b0dd-8f48-421d-a74c-79cf6faa0693	PCS	PIECES	Measure	2026-02-17 18:16:57.484	2026-02-17 18:49:44.621
7d3161fb-1bf1-4f4e-b348-ba6212abecd9	PRS	PAIRS	Measure	2026-02-17 18:16:58.802	2026-02-17 18:49:45.936
\.


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."User" (id, email, "passwordHash", phone, role, "createdAt", "updatedAt", "tenantId", "createdById", "isVerified", "lastLogin", "branchId") FROM stdin;
e8b98f70-5d64-4ede-91a7-b10c94e4daf2	bala@gmail.com	$2b$10$UiPmpdWAAp0aGltcAcmPm.Jo.qh58.0OwNEoI.eBiMjDdRFywzNRe	9003112971	SALES_EXECUTIVE	2026-02-17 12:12:58.371	2026-02-17 12:12:58.371	\N	\N	f	\N	\N
a67ee2dc-8a74-4baa-a573-529c36db1294	admin@vmbillx.com	$2b$10$8vMXmX46CYAxOhnlXM3N9.k7oadiUT3WPlLf7D.5TnJejv6rJ9.xe	\N	SUPER_ADMIN	2026-02-17 07:48:48.085	2026-02-17 19:27:09.4	\N	\N	f	\N	\N
1faefc28-44ea-4788-a869-9cc00b54d022	kamal@gmail.com	$2b$10$5loZTaJHI67YNi.j72kVVe2EalE8JEnDDVF3EWklBTSD8ia5q02ly	9003112973	TENANT_ADMIN	2026-02-18 02:55:16.286	2026-02-18 02:55:16.286	f99a9763-6671-43a2-9dc5-45ef98e84483	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	f	\N	\N
9966af3c-2bbc-4429-8404-427cf5875654	kamala@gmail.com	$2b$10$55oHkPiThoE78drk4shI3uULO8hWjpXFdeNmG6OBQbWkTNEzaFwVK	9003112976	TENANT_ADMIN	2026-02-18 05:39:54.615	2026-02-18 05:39:54.615	4879dc97-bef5-4bad-8178-9882a796460d	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	f	\N	\N
67cdf375-9d2e-4f87-94f6-73c711470c3c	shafeeq@gmail.com	$2b$10$/4nQySrPElgGdWnCJbWtJePmqON5JdObhsB0u7dXUJNh7E8bdCLSO	8015055666	TENANT_ADMIN	2026-02-18 10:52:13.114	2026-02-18 10:52:13.114	f691c759-9a2a-454e-8c8c-24bd4e53fbe0	e8b98f70-5d64-4ede-91a7-b10c94e4daf2	f	\N	\N
bfa4a2e4-3f42-4eba-8dc5-64842ca46542	krishna046@gmail.com	$2b$10$XXTcfeKCILvnkGNEGM8gI.f8T9t/o/EyheYBe4ZObLZPwtnzTilOK	9852398562	SALES_EXECUTIVE	2026-02-19 04:47:00.126	2026-02-19 04:47:00.126	\N	\N	f	\N	\N
da3d61dd-9a33-42eb-9535-81980861e324	raj234@gmail.com	$2b$10$SloUQ469AnM8oTojnOT0suoXacYnVJrudWgeZrKjlN5cr6mYu.VcG	9876543210	SALES_EXECUTIVE	2026-02-19 04:53:32.465	2026-02-19 04:53:32.465	\N	\N	f	\N	\N
91f47c69-bf11-4df9-bad6-aa77017c39b2	varsha345@gmail.com	$2b$10$mOeHjMe7WQbscQxD8Snthed7snYvRwm4WUFiZzI9pw0XVoSxO58Xa	9865473825	SALES_EXECUTIVE	2026-02-19 04:57:12.731	2026-02-19 04:57:12.731	\N	\N	f	\N	\N
0e7acaa0-8082-4d09-be63-6acf7f6ebcea	naveen456@gmail.com	$2b$10$HhjppNRqFl3YXnfABiDfJutMDFR.apmnwZeXDiSCXQG03.gai73.O	8764353245	SALES_EXECUTIVE	2026-02-19 05:01:08.01	2026-02-19 05:01:08.01	\N	\N	f	\N	\N
c2eba27f-99ec-4b23-afbe-c12903e2e292	kumar134@gmail.com	$2b$10$t7id7y5yr3M4QpND0BAC7u.EXaiRdeMCL7qmyLodZBTZlXxc29b/K	6324531870	SALES_EXECUTIVE	2026-02-19 05:05:22.95	2026-02-19 05:05:22.95	\N	\N	f	\N	\N
d779f7c4-159d-4fa6-8e3e-da4fe8e951e1	murugesh543@gmail.com	$2b$10$.P1gtUdwi6sB2SjNSXikJOW8sIOvSARAlVX9dfa3njVjSVZJuKEze	6318456930	SALES_EXECUTIVE	2026-02-19 05:09:35.111	2026-02-19 05:09:35.111	\N	\N	f	\N	\N
770e9d0c-d91d-4170-955d-2a31d613d532	raj@abctraders.com	$2b$10$FSIuoCWY/DkDqGoY1HWEVuMHs8McxsMW7VExszQvaJI/XS.6DMO.q	9876543221	TENANT_ADMIN	2026-02-19 05:28:02.038	2026-02-19 05:28:02.038	225c9d12-c10a-45b4-8ee4-2774c79077d6	bfa4a2e4-3f42-4eba-8dc5-64842ca46542	f	\N	\N
c322a7fb-2a7b-4825-80a9-d7ddec991a81	amit@metrosupplies.com	$2b$10$T8kKgja6qeUXEs/pT3/rDe2NXkE1rgjI4QKBI3zSUM.9D81.yRcR6	8745238627	TENANT_ADMIN	2026-02-19 05:36:17.826	2026-02-19 05:36:17.826	b0c0d08b-2089-4840-8b73-cd4ae34bc4de	bfa4a2e4-3f42-4eba-8dc5-64842ca46542	f	\N	\N
894024e8-cbfc-4809-84eb-672ce5c3a6da	arjun@primeelectronics.com	$2b$10$6KkeuL0Tn4tiVEb3nCcuueplC4jsZ5CDv13TWvbGWQaxabAQS6KV6	6452765907	TENANT_ADMIN	2026-02-19 05:44:33.073	2026-02-19 05:44:33.073	41aa903f-5fca-4b46-921f-dbfb55740803	da3d61dd-9a33-42eb-9535-81980861e324	f	\N	\N
893cc9e8-04d1-429d-a8be-b0f5910d7536	subhajit@elite.com	$2b$10$TEGBtKCNoe6oCuQ4MOuFiecYAMtkPF0DwM/UkA/MJGZUHS.obvgqa	6583462923	TENANT_ADMIN	2026-02-19 05:50:18.945	2026-02-19 05:50:18.945	bd5f4200-8ff4-4d14-a7ab-7554b9c3457f	da3d61dd-9a33-42eb-9535-81980861e324	f	\N	\N
0a2ce532-a7ca-4815-9bda-9b4aa438216e	naveen@brightpharma.com	$2b$10$PkMGz5abkptxcodvM9xOweFnR3.L9z/3TAMa9fzU6uPClsGO7VnVa	9865373537	TENANT_ADMIN	2026-02-19 05:56:53.357	2026-02-19 05:56:53.357	974fdac4-f677-48e4-9685-d88e44acbd57	91f47c69-bf11-4df9-bad6-aa77017c39b2	f	\N	\N
68ab74ad-33fb-45a2-a75b-c77c9dd572d4	joseph@royalhardware.com	$2b$10$Yj4pWIT7ZxYyUKNKFYCTKee//SD7YoYEsLppePyvfM34XWvXXoJty	9844546377	TENANT_ADMIN	2026-02-19 06:01:47.721	2026-02-19 06:01:47.721	00a93a69-204b-4bcf-8521-eaa11d569171	91f47c69-bf11-4df9-bad6-aa77017c39b2	f	\N	\N
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
888115f3-9d20-4088-84c4-72a33922d871	e64e6f1e2c5f918551825ce550681ad4d163038d6096a41e7a12117bf1f94536	\N	20260217170000_add_commission_calc_type	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20260217170000_add_commission_calc_type\n\nDatabase error code: 42710\n\nDatabase error:\nERROR: type "CommissionCalcType" already exists\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42710), message: "type \\"CommissionCalcType\\" already exists", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("typecmds.c"), line: Some(1177), routine: Some("DefineEnum") }\n\n   0: sql_schema_connector::apply_migration::apply_script\n           with migration_name="20260217170000_add_commission_calc_type"\n             at schema-engine/connectors/sql-schema-connector/src/apply_migration.rs:106\n   1: schema_core::commands::apply_migrations::Applying migration\n           with migration_name="20260217170000_add_commission_calc_type"\n             at schema-engine/core/src/commands/apply_migrations.rs:91\n   2: schema_core::state::ApplyMigrations\n             at schema-engine/core/src/state.rs:226	2026-02-17 19:07:08.611781+00	2026-02-17 19:04:47.359761+00	0
3506d60d-3bcd-4830-a885-4837be47de8b	9ab96eb610e6b3fc78f085451905bb8d5e4c0cd74af3ea923f5b561651985dda	2026-02-17 07:20:30.784875+00	20260113081855_add_sales_exec_name	\N	\N	2026-02-17 07:20:30.097494+00	1
ac7af57e-7b5e-46a9-9692-a974d4fec4df	0be7c004cda34e3ab39f3c3af567ef566823b42349a3d6acde50438218aaec08	2026-02-17 07:20:42.926854+00	20260130215624_align_schema_with_doc	\N	\N	2026-02-17 07:20:42.27837+00	1
4cf3ec8a-c4ab-4b51-8502-913e0c4b378e	0869c9820159350397fc7efb421b4ce490d5cbc1a2db25daddfa54fdf52d061f	2026-02-17 07:20:31.678223+00	20260119014146_add_pricing_and_regions	\N	\N	2026-02-17 07:20:31.028193+00	1
d210e3ad-b728-4229-a2ed-7adb611a1486	568181d033ab461ed315ad1ac6b4676b5d55a64d847d89b15176d5be86598596	2026-02-17 07:20:32.593291+00	20260128131503_add_payment_request	\N	\N	2026-02-17 07:20:31.924131+00	1
7dcc040d-ce5f-4e26-9839-c9d368a4744d	0dcec9ee94b2b0686ffa216b1c15e65d2fe3f33f490c478cbf6a8d4cfb16f9ef	2026-02-17 07:20:50.414678+00	20260203175207_add_new_addons	\N	\N	2026-02-17 07:20:49.737605+00	1
a8de6d6e-a6c6-4fcc-950b-f62d8ac49291	b1380bca67a7e3eefc09d02588ec16510cfd94c41970aa66dc738cd246fafb0e	2026-02-17 07:20:33.537133+00	20260128151131_add_gst_inclusive_and_payment_links	\N	\N	2026-02-17 07:20:32.837271+00	1
38a3fca7-da2d-415c-b7c4-3ccb5576ac0b	be14df8944cd7543a7ec63a189aba729475b67d336a6bb53c046f1f380ea986f	2026-02-17 07:20:43.880494+00	20260130220533_sync_sales_details	\N	\N	2026-02-17 07:20:43.204594+00	1
84f977dc-c3d8-4512-935e-47da881a2766	8e7404d7a4f9b6c8e29f9c4958b6c525f75978a3ac5f6a290479dc99a57343b9	2026-02-17 07:20:34.41502+00	20260128165044_add_sales_status_and_archive	\N	\N	2026-02-17 07:20:33.79353+00	1
10e28bed-0d15-4c35-ade8-59d3b6d9e54d	ec5a8547fcf1ed9680285329de2f6846d36b407c86cb3a8c128f08e85f3a9c59	2026-02-17 07:20:35.336785+00	20260128170845_add_sales_executive_address_and_image	\N	\N	2026-02-17 07:20:34.692274+00	1
9f4f69f1-1238-4df2-88d2-1b41d5976209	f2fa5358bdb422d25b140ed1d5a1063b768c666a9f6d10dbb82d5fd1b3cb1c7c	2026-02-17 07:20:36.265341+00	20260128171823_add_tenant_address_fields	\N	\N	2026-02-17 07:20:35.58097+00	1
f74bb68b-ea06-4d8f-9bf1-1a21ab5ec58e	748961151132b8762ee86140d525904310338d101171f6d2312028a790d4f181	2026-02-17 07:20:44.773091+00	20260130221552_sync_schema_hsn_delete_cascade	\N	\N	2026-02-17 07:20:44.12675+00	1
1d6be5c3-24c3-497b-b31c-12f8e8a062e3	5713df786dd0e3e433907d1dcdd986103751c70388f145e20e571d5dd3900f94	2026-02-17 07:20:37.148532+00	20260128172052_add_pincode_to_sales_executive	\N	\N	2026-02-17 07:20:36.513599+00	1
4917bf72-7b9d-4d5d-b919-0cd39eda21c1	7eeb06e65862ad2c7e51e27fc45a998c45809db8f413b4793f1a95e6e9cc28f4	2026-02-17 07:20:38.145+00	20260128173103_	\N	\N	2026-02-17 07:20:37.445659+00	1
0d32464d-8a2b-460f-b975-6e09d8751a22	5b453f3f06bbfae461283ed8eea5f3564c6ca27615c4e790e545a99470215897	2026-02-17 07:20:39.142124+00	20260128191213_add_region_type_to_cities	\N	\N	2026-02-17 07:20:38.479836+00	1
bab38733-4779-42f6-b482-3f35fa0e9c64	f80a23793ac65013288aa6fc6688f9fa8aa69ff4b24068999ca77f299948e4be	2026-02-17 07:20:45.701188+00	20260130221902_payment_request_cascade	\N	\N	2026-02-17 07:20:45.018041+00	1
f4b20e7b-51fc-4ddc-a067-90fa0873cbae	3f808a85eacd3956369cbdef2827b177a2d6fef5cf70c3fc7d2c7425f51459b8	2026-02-17 07:20:40.058719+00	20260128194553_add_created_by_to_tenant	\N	\N	2026-02-17 07:20:39.410881+00	1
35156bb8-7bc4-4455-92c6-98fc0560e8d1	a297cad59311874c09b7e35945e69dd2155edfb49676b3da491b3b8589e75cd4	2026-02-17 07:20:41.118461+00	20260128195951_add_created_by_to_user	\N	\N	2026-02-17 07:20:40.301101+00	1
ff966733-abc1-4af1-bf2d-4b209c0ba5cb	e05b01885188793a51d6fb5ec81c1e52c5c3beacc5914b757ffc7445902060a8	2026-02-17 07:22:03.30637+00	20260217072201_add_bundled_addons_support	\N	\N	2026-02-17 07:22:02.497075+00	1
01560786-b444-4b46-8767-d6cea9bacbc3	eead4bc3ee24028c38712d184cc9b8b486963976c166060db86d936a73bdfec8	2026-02-17 07:20:42.032208+00	20260130211928_add_tenant_status	\N	\N	2026-02-17 07:20:41.36221+00	1
133da507-d48e-4dcc-b0d2-6f2104b101b3	bd7b025a630064763f1efe62fe1d99ae729d74c9526adaaa22ebe3fd6b918dc9	2026-02-17 07:20:46.749296+00	20260130222415_allow_cascade_delete_sales_user_and_invoices	\N	\N	2026-02-17 07:20:45.950429+00	1
78247fcb-cb3c-4e17-9288-a5f814dfbcca	6edab7a73678a2297261462229b028c73aa9d9c91b61c4117ba7dfacac8e3ce5	2026-02-17 07:20:47.647179+00	20260131063849_add_new_addons	\N	\N	2026-02-17 07:20:46.99389+00	1
3131f7fd-960c-451a-87a4-c945f41bd821	8b9a7e1286210d520ac5e40c96c9e3f6f4c2d38b1c1a4e0b958497199db065e1	2026-02-17 07:20:48.565562+00	20260131085702_add_partial_payment_fields	\N	\N	2026-02-17 07:20:47.955577+00	1
1b4cbd0f-34f9-4903-8375-0df3f2fbf44c	d158f4155cfdb578572a23cfe6ed8e6173a74dae234fbbaa4fe39272857840dd	2026-02-17 11:30:21.279405+00	20260217123000_add_sales_commission_rules	\N	\N	2026-02-17 11:30:20.141929+00	1
8f4e5203-052d-44d2-aa13-99ee981fa33b	908d22f960e461e9d371daf69d62e8ff45150cba200534d1c59fef7fe355380a	2026-02-17 07:20:49.493524+00	20260131091953_add_customer_ledger	\N	\N	2026-02-17 07:20:48.847772+00	1
7ba07221-2ae7-4e43-b4ed-00dc5f93bf37	d2ae2c46b749e2ab1623fe85ff2d8d57fbec4448f6043c263b9e899a7a20d2aa	2026-02-17 19:07:19.774105+00	20260217170000_add_commission_calc_type	\N	\N	2026-02-17 19:07:19.090917+00	1
d0080fe5-2055-4e26-8544-520a16f1a935	0623bd6e6939228bd90242f9a275c4d6fea65aadd0449221e36556a589ca468b	2026-02-17 19:07:20.804264+00	20260217234000_add_platform_settings	\N	\N	2026-02-17 19:07:20.031365+00	1
629ff1bd-bdb4-4cb4-905b-48c6786dd739	dab4ac45b5160eb0190e0075e897357cb620459142fddd03ffdc2e57c45c8a31	2026-02-19 07:59:38.235759+00	20260219103000_add_customer_credit_terms_fields	\N	\N	2026-02-19 07:59:37.262301+00	1
160c32f2-cb20-4001-be91-3cb9b5e52d1f	0afc0c4e641da67968f48eb21195189dea76b58368e02c32d21f06ca30dfa5cf	2026-02-21 04:58:44.626823+00	20260221094500_add_app_notifications	\N	\N	2026-02-21 04:58:43.321643+00	1
5b88275e-7ef2-4790-9ce8-b5c1b600468f	102111c81cd2cf5dec990ec029ed639179c460ece49006e2348a743f11022e6b	2026-02-21 06:33:16.51965+00	20260221114000_add_tenant_messaging_and_invoice_share	\N	\N	2026-02-21 06:33:15.124099+00	1
\.


--
-- Name: AddOn AddOn_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AddOn"
    ADD CONSTRAINT "AddOn_pkey" PRIMARY KEY (id);


--
-- Name: AddonFeature AddonFeature_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AddonFeature"
    ADD CONSTRAINT "AddonFeature_pkey" PRIMARY KEY (id);


--
-- Name: AddonPlanMapping AddonPlanMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AddonPlanMapping"
    ADD CONSTRAINT "AddonPlanMapping_pkey" PRIMARY KEY (id);


--
-- Name: AppNotification AppNotification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AppNotification"
    ADD CONSTRAINT "AppNotification_pkey" PRIMARY KEY (id);


--
-- Name: AuditLog AuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_pkey" PRIMARY KEY (id);


--
-- Name: Branch Branch_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Branch"
    ADD CONSTRAINT "Branch_pkey" PRIMARY KEY (id);


--
-- Name: City City_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."City"
    ADD CONSTRAINT "City_pkey" PRIMARY KEY (id);


--
-- Name: CommissionRule CommissionRule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CommissionRule"
    ADD CONSTRAINT "CommissionRule_pkey" PRIMARY KEY (id);


--
-- Name: Commission Commission_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Commission"
    ADD CONSTRAINT "Commission_pkey" PRIMARY KEY (id);


--
-- Name: Coupon Coupon_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Coupon"
    ADD CONSTRAINT "Coupon_pkey" PRIMARY KEY (id);


--
-- Name: CustomerLedger CustomerLedger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CustomerLedger"
    ADD CONSTRAINT "CustomerLedger_pkey" PRIMARY KEY (id);


--
-- Name: Customer Customer_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Customer"
    ADD CONSTRAINT "Customer_pkey" PRIMARY KEY (id);


--
-- Name: Expense Expense_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_pkey" PRIMARY KEY (id);


--
-- Name: FeatureUsageLog FeatureUsageLog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."FeatureUsageLog"
    ADD CONSTRAINT "FeatureUsageLog_pkey" PRIMARY KEY (id);


--
-- Name: GstStateMaster GstStateMaster_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."GstStateMaster"
    ADD CONSTRAINT "GstStateMaster_pkey" PRIMARY KEY (state_code);


--
-- Name: HSNMaster HSNMaster_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."HSNMaster"
    ADD CONSTRAINT "HSNMaster_pkey" PRIMARY KEY (id);


--
-- Name: InvoiceItem InvoiceItem_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY (id);


--
-- Name: InvoiceSeries InvoiceSeries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceSeries"
    ADD CONSTRAINT "InvoiceSeries_pkey" PRIMARY KEY (id);


--
-- Name: InvoiceShareLog InvoiceShareLog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceShareLog"
    ADD CONSTRAINT "InvoiceShareLog_pkey" PRIMARY KEY (id);


--
-- Name: Invoice Invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_pkey" PRIMARY KEY (id);


--
-- Name: Item Item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Item"
    ADD CONSTRAINT "Item_pkey" PRIMARY KEY (id);


--
-- Name: PaymentRequest PaymentRequest_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PaymentRequest"
    ADD CONSTRAINT "PaymentRequest_pkey" PRIMARY KEY (id);


--
-- Name: Payment Payment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_pkey" PRIMARY KEY (id);


--
-- Name: Payout Payout_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payout"
    ADD CONSTRAINT "Payout_pkey" PRIMARY KEY (id);


--
-- Name: PincodeMaster PincodeMaster_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PincodeMaster"
    ADD CONSTRAINT "PincodeMaster_pkey" PRIMARY KEY (id);


--
-- Name: PlanFeature PlanFeature_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PlanFeature"
    ADD CONSTRAINT "PlanFeature_pkey" PRIMARY KEY (id);


--
-- Name: PlanPricing PlanPricing_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PlanPricing"
    ADD CONSTRAINT "PlanPricing_pkey" PRIMARY KEY (id);


--
-- Name: Plan Plan_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Plan"
    ADD CONSTRAINT "Plan_pkey" PRIMARY KEY (id);


--
-- Name: PlatformSetting PlatformSetting_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PlatformSetting"
    ADD CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY (id);


--
-- Name: PurchaseItem PurchaseItem_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PurchaseItem"
    ADD CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY (id);


--
-- Name: PurchasePayment PurchasePayment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PurchasePayment"
    ADD CONSTRAINT "PurchasePayment_pkey" PRIMARY KEY (id);


--
-- Name: Purchase Purchase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Purchase"
    ADD CONSTRAINT "Purchase_pkey" PRIMARY KEY (id);


--
-- Name: RemovedSalesExecutive RemovedSalesExecutive_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RemovedSalesExecutive"
    ADD CONSTRAINT "RemovedSalesExecutive_pkey" PRIMARY KEY (id);


--
-- Name: SACMaster SACMaster_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SACMaster"
    ADD CONSTRAINT "SACMaster_pkey" PRIMARY KEY (id);


--
-- Name: SalesActivation SalesActivation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesActivation"
    ADD CONSTRAINT "SalesActivation_pkey" PRIMARY KEY (id);


--
-- Name: SalesCommissionRule SalesCommissionRule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesCommissionRule"
    ADD CONSTRAINT "SalesCommissionRule_pkey" PRIMARY KEY (id);


--
-- Name: SalesExecutive SalesExecutive_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesExecutive"
    ADD CONSTRAINT "SalesExecutive_pkey" PRIMARY KEY (id);


--
-- Name: State State_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."State"
    ADD CONSTRAINT "State_pkey" PRIMARY KEY (id);


--
-- Name: StockAdjustment StockAdjustment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StockAdjustment"
    ADD CONSTRAINT "StockAdjustment_pkey" PRIMARY KEY (id);


--
-- Name: SubscriptionAddOn SubscriptionAddOn_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionAddOn"
    ADD CONSTRAINT "SubscriptionAddOn_pkey" PRIMARY KEY (id);


--
-- Name: SubscriptionAuditLog SubscriptionAuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionAuditLog"
    ADD CONSTRAINT "SubscriptionAuditLog_pkey" PRIMARY KEY (id);


--
-- Name: Subscription Subscription_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_pkey" PRIMARY KEY (id);


--
-- Name: Supplier Supplier_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Supplier"
    ADD CONSTRAINT "Supplier_pkey" PRIMARY KEY (id);


--
-- Name: TenantAddOn TenantAddOn_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantAddOn"
    ADD CONSTRAINT "TenantAddOn_pkey" PRIMARY KEY (id);


--
-- Name: TenantMessagingConfig TenantMessagingConfig_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantMessagingConfig"
    ADD CONSTRAINT "TenantMessagingConfig_pkey" PRIMARY KEY (id);


--
-- Name: TenantOverride TenantOverride_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantOverride"
    ADD CONSTRAINT "TenantOverride_pkey" PRIMARY KEY (id);


--
-- Name: Tenant Tenant_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Tenant"
    ADD CONSTRAINT "Tenant_pkey" PRIMARY KEY (id);


--
-- Name: UQCMaster UQCMaster_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."UQCMaster"
    ADD CONSTRAINT "UQCMaster_pkey" PRIMARY KEY (id);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: AddonFeature_addonId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AddonFeature_addonId_idx" ON public."AddonFeature" USING btree ("addonId");


--
-- Name: AddonPlanMapping_addonId_planId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AddonPlanMapping_addonId_planId_key" ON public."AddonPlanMapping" USING btree ("addonId", "planId");


--
-- Name: AddonPlanMapping_planId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AddonPlanMapping_planId_idx" ON public."AddonPlanMapping" USING btree ("planId");


--
-- Name: AppNotification_kind_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AppNotification_kind_createdAt_idx" ON public."AppNotification" USING btree (kind, "createdAt");


--
-- Name: AppNotification_recipientUserId_isRead_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AppNotification_recipientUserId_isRead_createdAt_idx" ON public."AppNotification" USING btree ("recipientUserId", "isRead", "createdAt");


--
-- Name: Branch_tenantId_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Branch_tenantId_code_key" ON public."Branch" USING btree ("tenantId", code);


--
-- Name: Branch_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Branch_tenantId_idx" ON public."Branch" USING btree ("tenantId");


--
-- Name: City_name_stateId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "City_name_stateId_key" ON public."City" USING btree (name, "stateId");


--
-- Name: City_stateId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "City_stateId_idx" ON public."City" USING btree ("stateId");


--
-- Name: CommissionRule_region_action_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "CommissionRule_region_action_key" ON public."CommissionRule" USING btree (region, action);


--
-- Name: Coupon_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Coupon_code_key" ON public."Coupon" USING btree (code);


--
-- Name: CustomerLedger_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CustomerLedger_customerId_idx" ON public."CustomerLedger" USING btree ("customerId");


--
-- Name: CustomerLedger_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CustomerLedger_tenantId_idx" ON public."CustomerLedger" USING btree ("tenantId");


--
-- Name: Expense_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Expense_category_idx" ON public."Expense" USING btree (category);


--
-- Name: Expense_supplierId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Expense_supplierId_idx" ON public."Expense" USING btree ("supplierId");


--
-- Name: Expense_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Expense_tenantId_idx" ON public."Expense" USING btree ("tenantId");


--
-- Name: FeatureUsageLog_tenantId_featureKey_month_year_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "FeatureUsageLog_tenantId_featureKey_month_year_key" ON public."FeatureUsageLog" USING btree ("tenantId", "featureKey", month, year);


--
-- Name: HSNMaster_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "HSNMaster_code_key" ON public."HSNMaster" USING btree (code);


--
-- Name: InvoiceSeries_tenantId_branchId_documentType_financialYear_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "InvoiceSeries_tenantId_branchId_documentType_financialYear_key" ON public."InvoiceSeries" USING btree ("tenantId", "branchId", "documentType", "financialYear");


--
-- Name: InvoiceSeries_tenantId_branchId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "InvoiceSeries_tenantId_branchId_idx" ON public."InvoiceSeries" USING btree ("tenantId", "branchId");


--
-- Name: InvoiceShareLog_tenantId_invoiceId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "InvoiceShareLog_tenantId_invoiceId_createdAt_idx" ON public."InvoiceShareLog" USING btree ("tenantId", "invoiceId", "createdAt");


--
-- Name: PaymentRequest_linkToken_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PaymentRequest_linkToken_key" ON public."PaymentRequest" USING btree ("linkToken");


--
-- Name: PaymentRequest_quotationNumber_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PaymentRequest_quotationNumber_key" ON public."PaymentRequest" USING btree ("quotationNumber");


--
-- Name: PincodeMaster_district_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "PincodeMaster_district_idx" ON public."PincodeMaster" USING btree (district);


--
-- Name: PincodeMaster_pincode_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "PincodeMaster_pincode_idx" ON public."PincodeMaster" USING btree (pincode);


--
-- Name: PincodeMaster_stateName_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "PincodeMaster_stateName_idx" ON public."PincodeMaster" USING btree ("stateName");


--
-- Name: PlanFeature_planId_featureKey_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PlanFeature_planId_featureKey_key" ON public."PlanFeature" USING btree ("planId", "featureKey");


--
-- Name: PlanPricing_planId_region_interval_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PlanPricing_planId_region_interval_key" ON public."PlanPricing" USING btree ("planId", region, "interval");


--
-- Name: PlatformSetting_scope_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "PlatformSetting_scope_idx" ON public."PlatformSetting" USING btree (scope);


--
-- Name: PlatformSetting_scope_section_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "PlatformSetting_scope_section_key" ON public."PlatformSetting" USING btree (scope, section);


--
-- Name: Purchase_supplierId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Purchase_supplierId_idx" ON public."Purchase" USING btree ("supplierId");


--
-- Name: Purchase_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Purchase_tenantId_idx" ON public."Purchase" USING btree ("tenantId");


--
-- Name: RemovedSalesExecutive_originalId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "RemovedSalesExecutive_originalId_key" ON public."RemovedSalesExecutive" USING btree ("originalId");


--
-- Name: SACMaster_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SACMaster_code_key" ON public."SACMaster" USING btree (code);


--
-- Name: SalesActivation_tenantId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SalesActivation_tenantId_key" ON public."SalesActivation" USING btree ("tenantId");


--
-- Name: SalesCommissionRule_salesId_action_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SalesCommissionRule_salesId_action_key" ON public."SalesCommissionRule" USING btree ("salesId", action);


--
-- Name: SalesCommissionRule_salesId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SalesCommissionRule_salesId_idx" ON public."SalesCommissionRule" USING btree ("salesId");


--
-- Name: SalesExecutive_employeeId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SalesExecutive_employeeId_key" ON public."SalesExecutive" USING btree ("employeeId");


--
-- Name: SalesExecutive_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SalesExecutive_userId_key" ON public."SalesExecutive" USING btree ("userId");


--
-- Name: State_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "State_code_key" ON public."State" USING btree (code);


--
-- Name: State_gstCode_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "State_gstCode_key" ON public."State" USING btree ("gstCode");


--
-- Name: State_name_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "State_name_key" ON public."State" USING btree (name);


--
-- Name: StockAdjustment_itemId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "StockAdjustment_itemId_idx" ON public."StockAdjustment" USING btree ("itemId");


--
-- Name: StockAdjustment_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "StockAdjustment_tenantId_idx" ON public."StockAdjustment" USING btree ("tenantId");


--
-- Name: Subscription_tenantId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Subscription_tenantId_key" ON public."Subscription" USING btree ("tenantId");


--
-- Name: Supplier_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Supplier_tenantId_idx" ON public."Supplier" USING btree ("tenantId");


--
-- Name: TenantAddOn_addonId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TenantAddOn_addonId_idx" ON public."TenantAddOn" USING btree ("addonId");


--
-- Name: TenantAddOn_tenantId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TenantAddOn_tenantId_idx" ON public."TenantAddOn" USING btree ("tenantId");


--
-- Name: TenantMessagingConfig_tenantId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "TenantMessagingConfig_tenantId_key" ON public."TenantMessagingConfig" USING btree ("tenantId");


--
-- Name: TenantMessagingConfig_tenantId_updatedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TenantMessagingConfig_tenantId_updatedAt_idx" ON public."TenantMessagingConfig" USING btree ("tenantId", "updatedAt");


--
-- Name: TenantOverride_tenantId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "TenantOverride_tenantId_key" ON public."TenantOverride" USING btree ("tenantId");


--
-- Name: UQCMaster_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "UQCMaster_code_key" ON public."UQCMaster" USING btree (code);


--
-- Name: User_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);


--
-- Name: User_phone_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "User_phone_key" ON public."User" USING btree (phone);


--
-- Name: AddonFeature AddonFeature_addonId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AddonFeature"
    ADD CONSTRAINT "AddonFeature_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES public."AddOn"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AddonPlanMapping AddonPlanMapping_addonId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AddonPlanMapping"
    ADD CONSTRAINT "AddonPlanMapping_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES public."AddOn"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AddonPlanMapping AddonPlanMapping_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AddonPlanMapping"
    ADD CONSTRAINT "AddonPlanMapping_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AppNotification AppNotification_recipientUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AppNotification"
    ADD CONSTRAINT "AppNotification_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AuditLog AuditLog_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Branch Branch_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Branch"
    ADD CONSTRAINT "Branch_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: City City_stateId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."City"
    ADD CONSTRAINT "City_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES public."State"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Commission Commission_salesId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Commission"
    ADD CONSTRAINT "Commission_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES public."SalesExecutive"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CustomerLedger CustomerLedger_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CustomerLedger"
    ADD CONSTRAINT "CustomerLedger_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CustomerLedger CustomerLedger_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CustomerLedger"
    ADD CONSTRAINT "CustomerLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Customer Customer_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Customer"
    ADD CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Expense Expense_supplierId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES public."Supplier"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Expense Expense_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: FeatureUsageLog FeatureUsageLog_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."FeatureUsageLog"
    ADD CONSTRAINT "FeatureUsageLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceItem InvoiceItem_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceItem InvoiceItem_itemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES public."Item"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: InvoiceSeries InvoiceSeries_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceSeries"
    ADD CONSTRAINT "InvoiceSeries_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceSeries InvoiceSeries_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceSeries"
    ADD CONSTRAINT "InvoiceSeries_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceShareLog InvoiceShareLog_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceShareLog"
    ADD CONSTRAINT "InvoiceShareLog_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceShareLog InvoiceShareLog_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InvoiceShareLog"
    ADD CONSTRAINT "InvoiceShareLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Invoice Invoice_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Invoice Invoice_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Invoice Invoice_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Item Item_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Item"
    ADD CONSTRAINT "Item_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PaymentRequest PaymentRequest_salesId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PaymentRequest"
    ADD CONSTRAINT "PaymentRequest_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES public."SalesExecutive"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Payment Payment_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Payout Payout_salesId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payout"
    ADD CONSTRAINT "Payout_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES public."SalesExecutive"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PlanFeature PlanFeature_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PlanFeature"
    ADD CONSTRAINT "PlanFeature_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PlanPricing PlanPricing_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PlanPricing"
    ADD CONSTRAINT "PlanPricing_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: PlatformSetting PlatformSetting_updatedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PlatformSetting"
    ADD CONSTRAINT "PlatformSetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: PurchaseItem PurchaseItem_itemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PurchaseItem"
    ADD CONSTRAINT "PurchaseItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES public."Item"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: PurchaseItem PurchaseItem_purchaseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PurchaseItem"
    ADD CONSTRAINT "PurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES public."Purchase"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PurchasePayment PurchasePayment_purchaseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PurchasePayment"
    ADD CONSTRAINT "PurchasePayment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES public."Purchase"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Purchase Purchase_supplierId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Purchase"
    ADD CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES public."Supplier"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Purchase Purchase_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Purchase"
    ADD CONSTRAINT "Purchase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SalesActivation SalesActivation_salesId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesActivation"
    ADD CONSTRAINT "SalesActivation_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES public."SalesExecutive"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SalesActivation SalesActivation_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesActivation"
    ADD CONSTRAINT "SalesActivation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SalesCommissionRule SalesCommissionRule_salesId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesCommissionRule"
    ADD CONSTRAINT "SalesCommissionRule_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES public."SalesExecutive"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SalesExecutive SalesExecutive_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SalesExecutive"
    ADD CONSTRAINT "SalesExecutive_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: StockAdjustment StockAdjustment_itemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StockAdjustment"
    ADD CONSTRAINT "StockAdjustment_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES public."Item"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: StockAdjustment StockAdjustment_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StockAdjustment"
    ADD CONSTRAINT "StockAdjustment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SubscriptionAddOn SubscriptionAddOn_addOnId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionAddOn"
    ADD CONSTRAINT "SubscriptionAddOn_addOnId_fkey" FOREIGN KEY ("addOnId") REFERENCES public."AddOn"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SubscriptionAddOn SubscriptionAddOn_subscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionAddOn"
    ADD CONSTRAINT "SubscriptionAddOn_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."Subscription"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SubscriptionAuditLog SubscriptionAuditLog_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionAuditLog"
    ADD CONSTRAINT "SubscriptionAuditLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Subscription Subscription_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Subscription Subscription_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Supplier Supplier_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Supplier"
    ADD CONSTRAINT "Supplier_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TenantAddOn TenantAddOn_addonId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantAddOn"
    ADD CONSTRAINT "TenantAddOn_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES public."AddOn"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TenantAddOn TenantAddOn_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantAddOn"
    ADD CONSTRAINT "TenantAddOn_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TenantMessagingConfig TenantMessagingConfig_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantMessagingConfig"
    ADD CONSTRAINT "TenantMessagingConfig_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TenantOverride TenantOverride_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TenantOverride"
    ADD CONSTRAINT "TenantOverride_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Tenant Tenant_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Tenant"
    ADD CONSTRAINT "Tenant_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: User User_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: User User_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: User User_tenantId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict EOEKJV9eH5ZMdGzf8rr0HiAJORohjyFTEE0H4plE5jcmzxQYkmE1yDfFPPDs5JX

