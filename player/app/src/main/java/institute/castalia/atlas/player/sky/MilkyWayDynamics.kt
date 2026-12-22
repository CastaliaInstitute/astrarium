package institute.castalia.atlas.player.sky

import kotlin.math.*

/** Lightweight test-particle motion in a fixed, smooth Milky Way potential.
 * Coordinates use a Galactocentric frame (kpc, kpc/Myr); it is not an N-body model.
 */
internal object MilkyWayDynamics {
    private const val G = 4.30091e-6 // kpc (km/s)^2 / solar mass
    private const val KMS_TO_KPC_MYR = 1.022712165e-3
    private const val R0 = 8.20
    private const val Z_SUN = 0.0208
    private const val SOLAR_CIRCULAR = 232.8
    private const val SOLAR_U = 11.1
    private const val SOLAR_V = 12.24
    private const val SOLAR_W = 7.25

    // ICRS Cartesian vector -> Galactic Cartesian vector (IAU rotation).
    private val m = arrayOf(
        doubleArrayOf(-0.0548755604, -0.8734370902, -0.4838350155),
        doubleArrayOf( 0.4941094279, -0.4448296300,  0.7469822445),
        doubleArrayOf(-0.8676661490, -0.1980763734,  0.4559837762)
    )

    data class State(var x: Double, var y: Double, var z: Double,
                     var vx: Double, var vy: Double, var vz: Double)
    data class Vec3(val x: Double, val y: Double, val z: Double)

    fun equatorialPositionPc(raRad: Double, decRad: Double, distancePc: Double): Vec3 =
        Vec3(distancePc * cos(decRad) * cos(raRad), distancePc * cos(decRad) * sin(raRad), distancePc * sin(decRad))

    fun initialState(raRad: Double, decRad: Double, distancePc: Double,
                     pmRaMasYr: Double, pmDecMasYr: Double, radialVelocityKmS: Double,
                     hasKinematics: Boolean): State {
        val pEq = equatorialPositionPc(raRad, decRad, distancePc)
        val pGal = rotateToGalactic(pEq)
        val x = R0 - pGal.x / 1000.0
        val y = pGal.y / 1000.0
        val z = Z_SUN + pGal.z / 1000.0

        if (!hasKinematics) {
            val r = hypot(x, y).coerceAtLeast(0.1)
            val vc = circularSpeedKmS(r)
            return State(x, y, z, -y / r * vc * KMS_TO_KPC_MYR,
                x / r * vc * KMS_TO_KPC_MYR, 0.0)
        }

        val ra = raRad
        val dec = decRad
        val distanceFactor = distancePc * 4.74047 / 1000.0
        val vRa = pmRaMasYr * distanceFactor
        val vDec = pmDecMasYr * distanceFactor
        val vEq = Vec3(
            radialVelocityKmS * cos(dec) * cos(ra) - vRa * sin(ra) - vDec * sin(dec) * cos(ra),
            radialVelocityKmS * cos(dec) * sin(ra) + vRa * cos(ra) - vDec * sin(dec) * sin(ra),
            radialVelocityKmS * sin(dec) + vDec * cos(dec)
        )
        val vGal = rotateToGalactic(vEq)
        // Convert from the heliocentric axes (X toward the Galactic centre) to
        // Galactocentric axes (X outward); add the Sun's motion around the Galaxy.
        return State(x, y, z,
            (-vGal.x - SOLAR_U) * KMS_TO_KPC_MYR,
            (vGal.y + SOLAR_CIRCULAR + SOLAR_V) * KMS_TO_KPC_MYR,
            (vGal.z + SOLAR_W) * KMS_TO_KPC_MYR)
    }

    /** Advance with kick-drift-kick leapfrog; a capped step keeps fast inner orbits stable. */
    fun advance(state: State, deltaMyr: Double) {
        if (!deltaMyr.isFinite() || deltaMyr == 0.0) return
        val steps = ceil(abs(deltaMyr) / 0.02).toInt().coerceIn(1, 20_000)
        val dt = deltaMyr / steps
        repeat(steps) {
            val a0 = acceleration(state.x, state.y, state.z)
            state.vx += 0.5 * a0.x * dt; state.vy += 0.5 * a0.y * dt; state.vz += 0.5 * a0.z * dt
            state.x += state.vx * dt; state.y += state.vy * dt; state.z += state.vz * dt
            val a1 = acceleration(state.x, state.y, state.z)
            state.vx += 0.5 * a1.x * dt; state.vy += 0.5 * a1.y * dt; state.vz += 0.5 * a1.z * dt
        }
    }

    fun heliocentricEquatorialPc(state: State): Vec3 {
        val gal = Vec3((R0 - state.x) * 1000.0, state.y * 1000.0, (state.z - Z_SUN) * 1000.0)
        // The IAU rotation is orthogonal, so the inverse is its transpose.
        return Vec3(m[0][0] * gal.x + m[1][0] * gal.y + m[2][0] * gal.z,
            m[0][1] * gal.x + m[1][1] * gal.y + m[2][1] * gal.z,
            m[0][2] * gal.x + m[1][2] * gal.y + m[2][2] * gal.z)
    }

    private fun rotateToGalactic(v: Vec3) = Vec3(
        m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
        m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
        m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z)

    // Axisymmetric starter model: one Miyamoto-Nagai disk, Hernquist bulge,
    // and spherical NFW halo, normalized near the measured solar circular speed.
    private fun acceleration(x: Double, y: Double, z: Double): Vec3 {
        val r2 = x * x + y * y
        var ax = 0.0; var ay = 0.0; var az = 0.0

        val diskMass = 8.0e10; val diskA = 3.0; val diskB = 0.28
        val zb = sqrt(z * z + diskB * diskB)
        val den = sqrt(r2 + (diskA + zb) * (diskA + zb))
        val disk = -G * diskMass / (den * den * den) * KMS_TO_KPC_MYR * KMS_TO_KPC_MYR
        ax += disk * x; ay += disk * y
        az += disk * (diskA + zb) / zb * z

        val r = sqrt(r2 + z * z).coerceAtLeast(1e-5)
        val bulgeMass = 8.9e9; val bulgeScale = 0.5
        val bulge = -G * bulgeMass / (r * (r + bulgeScale) * (r + bulgeScale)) * KMS_TO_KPC_MYR * KMS_TO_KPC_MYR
        ax += bulge * x; ay += bulge * y; az += bulge * z

        val haloMass = 1.15e12; val haloVirialRadius = 260.0; val concentration = 12.0
        val rs = haloVirialRadius / concentration
        fun f(q: Double) = ln(1.0 + q) - q / (1.0 + q)
        val enclosed = haloMass * f(r / rs) / f(concentration)
        val halo = -G * enclosed / (r * r * r) * KMS_TO_KPC_MYR * KMS_TO_KPC_MYR
        ax += halo * x; ay += halo * y; az += halo * z
        return Vec3(ax, ay, az)
    }

    private fun circularSpeedKmS(radiusKpc: Double): Double {
        val a = acceleration(radiusKpc, 0.0, 0.0).x
        return sqrt(abs(a) * radiusKpc) / KMS_TO_KPC_MYR
    }
}
