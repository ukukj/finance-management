package com.investment.dashboard.principle

import jakarta.validation.constraints.Size
import java.time.OffsetDateTime

data class PrinciplesView(val content: String, val updatedAt: OffsetDateTime?)

data class PutPrinciplesRequest(
    @field:Size(max = MAX_CONTENT_LENGTH)
    val content: String,
)

private const val MAX_CONTENT_LENGTH = 5000
