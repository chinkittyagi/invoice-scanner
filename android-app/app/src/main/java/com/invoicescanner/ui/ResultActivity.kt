package com.invoicescanner.ui

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.invoicescanner.R
import com.invoicescanner.databinding.ActivityResultBinding
import com.invoicescanner.model.InvoiceItem

class ResultActivity : AppCompatActivity() {

    private lateinit var binding: ActivityResultBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityResultBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val status = intent.getStringExtra("status") ?: "rejected"

        if (status == "rejected") {
            showRejected()
        } else {
            showAccepted()
        }

        binding.btnScanAnother.setOnClickListener {
            finish()
        }
    }

    private fun showRejected() {
        binding.cardRejected.visibility = View.VISIBLE
        binding.acceptedLayout.visibility = View.GONE

        val message = intent.getStringExtra("message")
            ?: "Invoice is not clear. Please upload a clearer image."
        binding.tvRejectedMessage.text = message
    }

    private fun showAccepted() {
        binding.cardRejected.visibility = View.GONE
        binding.acceptedLayout.visibility = View.VISIBLE

        val transactionType = intent.getStringExtra("transaction_type") ?: "CREDIT"
        val companyName = intent.getStringExtra("company_name") ?: "Unknown"
        val invoiceNumber = intent.getStringExtra("invoice_number") ?: "-"
        val totalAmount = intent.getDoubleExtra("total_amount", 0.0)

        // Transaction type badge
        binding.tvTransactionType.text = transactionType
        if (transactionType == "CREDIT") {
            binding.tvTransactionType.setBackgroundResource(R.drawable.bg_badge_credit)
            binding.tvTransactionType.setTextColor(ContextCompat.getColor(this, R.color.credit_text))
        } else {
            binding.tvTransactionType.setBackgroundResource(R.drawable.bg_badge_debit)
            binding.tvTransactionType.setTextColor(ContextCompat.getColor(this, R.color.debit_text))
        }

        binding.tvCompanyName.text = companyName
        binding.tvInvoiceNumber.text = invoiceNumber
        binding.tvTotalAmount.text = if (totalAmount > 0) "₹${String.format("%,.2f", totalAmount)}" else "-"

        // Parse and display items
        val itemsJson = intent.getStringExtra("items_json")
        if (!itemsJson.isNullOrEmpty()) {
            val type = object : TypeToken<List<InvoiceItem>>() {}.type
            val items: List<InvoiceItem> = Gson().fromJson(itemsJson, type)
            displayItems(items)
        }
    }

    private fun displayItems(items: List<InvoiceItem>) {
        val container = binding.itemsContainer
        container.removeAllViews()

        // Header row
        val header = LayoutInflater.from(this).inflate(R.layout.item_invoice_row, container, false)
        header.findViewById<TextView>(R.id.tvItemDesc).apply {
            text = "Description"
            setTypeface(null, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.gray_text))
            textSize = 12f
        }
        header.findViewById<TextView>(R.id.tvItemQty).apply {
            text = "Qty"
            setTypeface(null, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.gray_text))
            textSize = 12f
        }
        header.findViewById<TextView>(R.id.tvItemAmount).apply {
            text = "Amount"
            setTypeface(null, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.gray_text))
            textSize = 12f
        }
        container.addView(header)

        // Divider
        val divider = View(this).apply {
            layoutParams = android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT, 1
            ).apply { topMargin = 8; bottomMargin = 4 }
            setBackgroundColor(ContextCompat.getColor(context, R.color.gray_light))
        }
        container.addView(divider)

        // Item rows
        for (item in items) {
            val row = LayoutInflater.from(this).inflate(R.layout.item_invoice_row, container, false)
            row.findViewById<TextView>(R.id.tvItemDesc).text = item.displayName()
            row.findViewById<TextView>(R.id.tvItemQty).text = "x${item.quantity?.toInt() ?: 1}"
            row.findViewById<TextView>(R.id.tvItemAmount).text =
                if ((item.amount ?: 0.0) > 0) "₹${String.format("%,.2f", item.amount)}" else "-"
            container.addView(row)
        }
    }
}
