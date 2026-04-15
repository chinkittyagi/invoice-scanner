package com.invoicescanner.api

import com.invoicescanner.model.InvoiceResponse
import okhttp3.MultipartBody
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part

interface ApiService {

    @Multipart
    @POST("/upload-invoice")
    suspend fun uploadInvoice(
        @Part invoice: MultipartBody.Part
    ): InvoiceResponse
}
