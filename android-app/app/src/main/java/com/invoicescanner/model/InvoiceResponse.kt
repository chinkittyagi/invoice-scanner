package com.invoicescanner.model

import com.google.gson.annotations.SerializedName

data class InvoiceResponse(
    @SerializedName("status") val status: String,
    @SerializedName("message") val message: String? = null,
    @SerializedName("transaction_type") val transactionType: String? = null,
    @SerializedName("company_name") val companyName: String? = null,
    @SerializedName("invoice_number") val invoiceNumber: String? = null,
    @SerializedName("total_amount") val totalAmount: Double? = null,
    @SerializedName("items") val items: List<InvoiceItem>? = null
)

data class InvoiceItem(
    @SerializedName("description") val description: String? = null,
    @SerializedName("name") val name: String? = null,
    @SerializedName("quantity") val quantity: Double? = null,
    @SerializedName("unit_price") val unitPrice: Double? = null,
    @SerializedName("amount") val amount: Double? = null
) {
    fun displayName(): String = description ?: name ?: "Unknown Item"
}
