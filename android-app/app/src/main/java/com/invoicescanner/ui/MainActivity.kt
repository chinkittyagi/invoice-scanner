package com.invoicescanner.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.view.View
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.lifecycleScope
import com.invoicescanner.api.RetrofitClient
import com.invoicescanner.databinding.ActivityMainBinding
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.io.FileOutputStream

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private var currentImageFile: File? = null
    private var compressedFile: File? = null

    // Camera launcher
    private val cameraLauncher = registerForActivityResult(
        ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && currentImageFile != null) {
            compressAndPreview(currentImageFile!!)
        }
    }

    // Gallery launcher
    private val galleryLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        uri?.let { handleGalleryResult(it) }
    }

    // Permission launcher
    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val cameraGranted = permissions[Manifest.permission.CAMERA] ?: false
        if (cameraGranted) {
            launchCamera()
        } else {
            Toast.makeText(this, "Camera permission required", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.btnCapture.setOnClickListener { checkCameraPermission() }
        binding.btnGallery.setOnClickListener { galleryLauncher.launch("image/*") }
        binding.btnSubmit.setOnClickListener { uploadInvoice() }
    }

    private fun checkCameraPermission() {
        when {
            ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED -> launchCamera()
            else -> {
                val permissions = mutableListOf(Manifest.permission.CAMERA)
                if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.S_V2) {
                    permissions.add(Manifest.permission.READ_EXTERNAL_STORAGE)
                }
                permissionLauncher.launch(permissions.toTypedArray())
            }
        }
    }

    private fun launchCamera() {
        val imageFile = File(externalCacheDir, "invoice_${System.currentTimeMillis()}.jpg")
        currentImageFile = imageFile
        val uri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", imageFile)
        cameraLauncher.launch(uri)
    }

    private fun handleGalleryResult(uri: Uri) {
        try {
            val inputStream = contentResolver.openInputStream(uri)
            val tempFile = File(externalCacheDir, "gallery_${System.currentTimeMillis()}.jpg")
            inputStream?.use { input ->
                FileOutputStream(tempFile).use { output ->
                    input.copyTo(output)
                }
            }
            currentImageFile = tempFile
            compressAndPreview(tempFile)
        } catch (e: Exception) {
            Toast.makeText(this, "Failed to load image", Toast.LENGTH_SHORT).show()
        }
    }

    private fun compressAndPreview(file: File) {
        lifecycleScope.launch {
            val compressed = withContext(Dispatchers.IO) {
                compressImage(file)
            }
            compressedFile = compressed

            // Show preview
            val bitmap = BitmapFactory.decodeFile(compressed.absolutePath)
            binding.imgPreview.setImageBitmap(bitmap)
            binding.imgPreview.visibility = View.VISIBLE
            binding.placeholderLayout.visibility = View.GONE

            // Enable submit
            binding.btnSubmit.isEnabled = true
            binding.btnSubmit.alpha = 1.0f
        }
    }

    private fun compressImage(file: File): File {
        val bitmap = BitmapFactory.decodeFile(file.absolutePath)

        // Scale down if too large
        val maxDim = 1600
        val scale = if (bitmap.width > maxDim || bitmap.height > maxDim) {
            maxDim.toFloat() / maxOf(bitmap.width, bitmap.height).toFloat()
        } else 1f

        val scaledBitmap = if (scale < 1f) {
            Bitmap.createScaledBitmap(
                bitmap,
                (bitmap.width * scale).toInt(),
                (bitmap.height * scale).toInt(),
                true
            )
        } else bitmap

        val output = File(externalCacheDir, "compressed_${System.currentTimeMillis()}.jpg")
        FileOutputStream(output).use { fos ->
            scaledBitmap.compress(Bitmap.CompressFormat.JPEG, 75, fos)
        }

        // If still > 1MB, reduce quality further
        if (output.length() > 1_000_000) {
            FileOutputStream(output).use { fos ->
                scaledBitmap.compress(Bitmap.CompressFormat.JPEG, 50, fos)
            }
        }

        if (scaledBitmap != bitmap) scaledBitmap.recycle()

        return output
    }

    private fun uploadInvoice() {
        val file = compressedFile ?: return

        setLoading(true)

        lifecycleScope.launch {
            try {
                val requestBody = file.asRequestBody("image/jpeg".toMediaType())
                val part = MultipartBody.Part.createFormData("invoice", file.name, requestBody)

                val response = withContext(Dispatchers.IO) {
                    RetrofitClient.apiService.uploadInvoice(part)
                }

                // Navigate to result screen
                val intent = Intent(this@MainActivity, ResultActivity::class.java).apply {
                    putExtra("status", response.status)
                    putExtra("message", response.message)
                    putExtra("transaction_type", response.transactionType)
                    putExtra("company_name", response.companyName)
                    putExtra("invoice_number", response.invoiceNumber)
                    putExtra("total_amount", response.totalAmount ?: 0.0)
                    // Pass items as JSON string
                    val itemsJson = com.google.gson.Gson().toJson(response.items ?: emptyList<Any>())
                    putExtra("items_json", itemsJson)
                }
                startActivity(intent)

            } catch (e: Exception) {
                val msg = when {
                    e.message?.contains("timeout", true) == true ->
                        "Request timed out. Please try again."
                    e.message?.contains("connect", true) == true ->
                        "Cannot connect to server. Check your connection."
                    else -> "Error: ${e.message}"
                }
                Toast.makeText(this@MainActivity, msg, Toast.LENGTH_LONG).show()
            } finally {
                setLoading(false)
            }
        }
    }

    private fun setLoading(loading: Boolean) {
        binding.loadingLayout.visibility = if (loading) View.VISIBLE else View.GONE
        binding.btnSubmit.isEnabled = !loading
        binding.btnCapture.isEnabled = !loading
        binding.btnGallery.isEnabled = !loading
        binding.btnSubmit.alpha = if (loading) 0.5f else 1.0f
    }
}
