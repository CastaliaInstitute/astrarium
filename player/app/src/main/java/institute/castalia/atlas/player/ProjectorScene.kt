package institute.castalia.atlas.player

/** Current full-screen content requested by the local Astrarium dashboard. */
object ProjectorScene {
    @Volatile
    var current: String = "stars"
}
