package institute.castalia.atlas.player.server

import android.content.Context
import org.bouncycastle.asn1.x500.X500Name
import org.bouncycastle.asn1.x509.BasicConstraints
import org.bouncycastle.asn1.x509.Extension
import org.bouncycastle.asn1.x509.ExtendedKeyUsage
import org.bouncycastle.asn1.x509.GeneralName
import org.bouncycastle.asn1.x509.GeneralNames
import org.bouncycastle.asn1.x509.KeyPurposeId
import org.bouncycastle.asn1.x509.KeyUsage
import org.bouncycastle.cert.X509v3CertificateBuilder
import org.bouncycastle.cert.jcajce.JcaX509CertificateConverter
import org.bouncycastle.cert.jcajce.JcaX509v3CertificateBuilder
import org.bouncycastle.jce.provider.BouncyCastleProvider
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder
import java.io.File
import java.net.InetAddress
import java.math.BigInteger
import java.nio.charset.StandardCharsets
import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.spec.ECGenParameterSpec
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64
import java.util.Date
import javax.net.ssl.KeyManagerFactory
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLServerSocketFactory
import java.security.cert.X509Certificate

/** Persistent per-projector TLS identity for offline browser camera and motion access. */
class LocalTlsIdentity private constructor(
    val hostName: String,
    val rootCertificatePem: ByteArray,
    val serverSocketFactory: SSLServerSocketFactory
) {
    companion object {
        private const val KEYSTORE_PASSWORD = "astrarium-local-tls"
        private val bcProvider = BouncyCastleProvider()

        fun loadOrCreate(context: Context, deviceId: String, ipv4Address: String? = null): LocalTlsIdentity {
            val app = context.applicationContext
            val host = "astrarium-$deviceId.local"
            val rootCertFile = File(app.filesDir, "astrarium-local-root.cer")
            val rootKeyFile = File(app.filesDir, "astrarium-local-root.pk8")
            val leafStoreFile = File(app.filesDir, "astrarium-local-server.p12")
            val rootCert: X509Certificate
            val rootKey: PrivateKey
            if (rootCertFile.isFile && rootKeyFile.isFile && leafStoreFile.isFile) {
                rootCert = rootCertFile.inputStream().use { input ->
                    java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(input) as X509Certificate
                }
                rootKey = KeyFactory.getInstance("EC", bcProvider).generatePrivate(PKCS8EncodedKeySpec(rootKeyFile.readBytes()))
            } else {
                val rootPair = ecKeyPair()
                val now = System.currentTimeMillis()
                rootCert = certificate(
                    subject = "CN=Astrarium Local Root $deviceId",
                    issuer = "CN=Astrarium Local Root $deviceId",
                    publicKey = rootPair.public,
                    signingKey = rootPair.private,
                    serial = serial(),
                    notBefore = Date(now - 86_400_000L),
                    notAfter = Date(now + 10L * 365 * 86_400_000L),
                    isCa = true,
                    dnsName = null,
                    verificationKey = rootPair.public
                )
                rootKey = rootPair.private
                rootCertFile.writeBytes(rootCert.encoded)
                rootKeyFile.writeBytes(rootKey.encoded)
                rootCertFile.setReadable(true, true)
                rootKeyFile.setReadable(true, true)
            }

            val leafKeyStore = KeyStore.getInstance("PKCS12").apply {
                if (leafStoreFile.isFile) leafStoreFile.inputStream().use { load(it, KEYSTORE_PASSWORD.toCharArray()) }
                else load(null, KEYSTORE_PASSWORD.toCharArray())
            }
            val normalizedIp = ipv4Address?.takeIf { it.matches(Regex("(?:\\d{1,3}\\.){3}\\d{1,3}")) }
                ?.takeIf { runCatching { InetAddress.getByName(it).address.size == 4 }.getOrDefault(false) }
            val existingLeaf = leafKeyStore.getCertificate("server") as? X509Certificate
            val existingSans = runCatching { existingLeaf?.subjectAlternativeNames.orEmpty() }.getOrDefault(emptyList())
            val hasDnsSan = existingSans.any { entry -> entry.size >= 2 && entry[0] == 2 && entry[1] == host }
            val hasIpSan = normalizedIp == null || existingSans.any { entry -> entry.size >= 2 && entry[0] == 7 && entry[1] == normalizedIp }
            if (!leafKeyStore.containsAlias("server") || !hasDnsSan || !hasIpSan) {
                if (leafKeyStore.containsAlias("server")) leafKeyStore.deleteEntry("server")
                val leafPair = ecKeyPair()
                val now = System.currentTimeMillis()
                val leaf = certificate(
                    subject = "CN=$host",
                    issuer = "CN=Astrarium Local Root $deviceId",
                    publicKey = leafPair.public,
                    signingKey = rootKey,
                    serial = serial(),
                    notBefore = Date(now - 86_400_000L),
                    notAfter = Date(now + 2L * 365 * 86_400_000L),
                    isCa = false,
                    dnsName = host,
                    ipAddress = normalizedIp,
                    verificationKey = rootCert.publicKey
                )
                leafKeyStore.setKeyEntry("server", leafPair.private, KEYSTORE_PASSWORD.toCharArray(), arrayOf(leaf, rootCert))
                leafStoreFile.outputStream().use { leafKeyStore.store(it, KEYSTORE_PASSWORD.toCharArray()) }
                leafStoreFile.setReadable(true, true)
            }
            val keyManagers = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm()).apply {
                init(leafKeyStore, KEYSTORE_PASSWORD.toCharArray())
            }
            val ssl = SSLContext.getInstance("TLS").apply { init(keyManagers.keyManagers, null, SecureRandom()) }
            val pem = "-----BEGIN CERTIFICATE-----\n" +
                Base64.getMimeEncoder(64, "\n".toByteArray(StandardCharsets.US_ASCII)).encodeToString(rootCert.encoded) +
                "\n-----END CERTIFICATE-----\n"
            return LocalTlsIdentity(host, pem.toByteArray(StandardCharsets.US_ASCII), ssl.serverSocketFactory)
        }

        private fun ecKeyPair(): KeyPair = KeyPairGenerator.getInstance("EC", bcProvider).apply {
            initialize(ECGenParameterSpec("secp256r1"), SecureRandom())
        }.generateKeyPair()

        private fun serial(): BigInteger = BigInteger(159, SecureRandom()).add(BigInteger.ONE)

        private fun certificate(
            subject: String,
            issuer: String,
            publicKey: java.security.PublicKey,
            signingKey: PrivateKey,
            serial: BigInteger,
            notBefore: Date,
            notAfter: Date,
            isCa: Boolean,
            dnsName: String?,
            ipAddress: String? = null,
            verificationKey: java.security.PublicKey
        ): X509Certificate {
            val issuerName = X500Name(issuer)
            val builder: X509v3CertificateBuilder = JcaX509v3CertificateBuilder(
                issuerName, serial, notBefore, notAfter, X500Name(subject), publicKey
            )
            builder.addExtension(Extension.basicConstraints, true, BasicConstraints(isCa))
            builder.addExtension(
                Extension.keyUsage,
                true,
                if (isCa) KeyUsage(KeyUsage.keyCertSign or KeyUsage.cRLSign)
                else KeyUsage(KeyUsage.digitalSignature)
            )
            if (!isCa) {
                builder.addExtension(Extension.extendedKeyUsage, false, ExtendedKeyUsage(KeyPurposeId.id_kp_serverAuth))
                if (dnsName != null || ipAddress != null) {
                    val names = buildList {
                        dnsName?.let { add(GeneralName(GeneralName.dNSName, it)) }
                        ipAddress?.let { add(GeneralName(GeneralName.iPAddress, it)) }
                    }
                    builder.addExtension(Extension.subjectAlternativeName, false, GeneralNames(names.toTypedArray()))
                }
            }
            val signer = JcaContentSignerBuilder("SHA256withECDSA").setProvider(bcProvider).build(signingKey)
            return JcaX509CertificateConverter().setProvider(bcProvider).getCertificate(builder.build(signer)).also {
                it.checkValidity(Date())
                it.verify(verificationKey)
            }
        }
    }
}
