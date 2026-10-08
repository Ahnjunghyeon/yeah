// Fill these with verified operator details before publishing a final legal notice.
export const legalOperator = {
  name: process.env.LEGAL_OPERATOR_NAME?.trim() || "",
  email: process.env.LEGAL_CONTACT_EMAIL?.trim() || "",
  representative: process.env.LEGAL_REPRESENTATIVE?.trim() || "",
  businessNumber: process.env.LEGAL_BUSINESS_NUMBER?.trim() || "",
  commerceNumber: process.env.LEGAL_COMMERCE_NUMBER?.trim() || "",
  address: process.env.LEGAL_ADDRESS?.trim() || "",
  phone: process.env.LEGAL_PHONE?.trim() || "",
};
