package com.investment.dashboard.principle

import org.springframework.data.repository.findByIdOrNull
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.OffsetDateTime

@Service
class PrinciplesService(private val repository: InvestmentPrinciplesRepository, private val clock: Clock) {

    @Transactional(readOnly = true)
    fun get(): PrinciplesView {
        val saved = repository.findByIdOrNull(SINGLE_ROW_ID)
        return PrinciplesView(saved?.content.orEmpty(), saved?.updatedAt?.inClockZone())
    }

    @Transactional
    fun put(request: PutPrinciplesRequest): PrinciplesView {
        val now = OffsetDateTime.now(clock)
        val saved = repository.findByIdOrNull(SINGLE_ROW_ID)
            ?.apply {
                content = request.content
                updatedAt = now
            }
            ?: repository.save(InvestmentPrinciples(request.content, now))
        return PrinciplesView(saved.content, saved.updatedAt.inClockZone())
    }

    private fun OffsetDateTime.inClockZone(): OffsetDateTime = atZoneSameInstant(clock.zone).toOffsetDateTime()
}
