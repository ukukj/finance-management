package com.investment.dashboard.principle

import jakarta.validation.Valid
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/principles")
class PrinciplesController(private val principlesService: PrinciplesService) {

    @GetMapping
    fun principles(): PrinciplesView = principlesService.get()

    @PutMapping
    fun putPrinciples(@Valid @RequestBody request: PutPrinciplesRequest): PrinciplesView =
        principlesService.put(request)
}
