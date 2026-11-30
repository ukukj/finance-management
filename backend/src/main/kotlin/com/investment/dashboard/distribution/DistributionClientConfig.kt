package com.investment.dashboard.distribution

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder
import org.springframework.boot.http.client.HttpClientSettings
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpHeaders
import org.springframework.web.client.RestClient
import java.time.Duration

@ConfigurationProperties("app.distribution")
data class DistributionProperties(
    val kodexBaseUrl: String = "https://www.samsungfund.com",
    val tigerBaseUrl: String = "https://investments.miraeasset.com",
    val userAgent: String = "Mozilla/5.0",
    val connectTimeout: Duration = DEFAULT_CONNECT_TIMEOUT,
    val readTimeout: Duration = DEFAULT_READ_TIMEOUT,
)

private val DEFAULT_CONNECT_TIMEOUT = Duration.ofSeconds(5)
private val DEFAULT_READ_TIMEOUT = Duration.ofSeconds(15)

@Configuration(proxyBeanMethods = false)
class DistributionClientConfig {

    @Bean
    fun kodexDistributionClient(builder: RestClient.Builder, properties: DistributionProperties) =
        KodexDistributionClient(configured(builder, properties), properties.kodexBaseUrl)

    @Bean
    fun tigerDistributionClient(builder: RestClient.Builder, properties: DistributionProperties) =
        TigerDistributionClient(configured(builder, properties), properties.tigerBaseUrl)

    private fun configured(builder: RestClient.Builder, properties: DistributionProperties): RestClient.Builder {
        val settings = HttpClientSettings.defaults().withTimeouts(properties.connectTimeout, properties.readTimeout)
        return builder.clone()
            .requestFactory(ClientHttpRequestFactoryBuilder.detect().build(settings))
            .defaultHeader(HttpHeaders.USER_AGENT, properties.userAgent)
    }
}
