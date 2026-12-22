# Appendix B. Photon guidance, endoscope transit, and full-hull comparisons

## Dark-sector photon guide, wormhole transit, and the Bethlehem target

## First, the idea in everyday language

The lead story keeps A.R.G.O. and its crew at home. Picture dark matter as a transparent gravity map: light passes through it, and its gravity bends the light's path. Dark matter does not shine, swallow, store, or carry the photons. The story calls the changing dark-matter pattern an “endoscope” or “conduit,” but those are names for an imagined gravitational effect, not a physical pipe.

An ordinary lens can bend, delay, focus, or split light that already exists. It cannot make a flash sent today arrive at a witness in 6 BCE. The story therefore needs a larger spacetime loop that lets a photon move forward along its path and still reach an event labeled as earlier by Earth's calendar. This book has not derived a metric or dark-matter source that can do that. Direct light absorption, emission, or scattering by dark matter would require a different, specified particle model and is not part of this gravity-only version.

A.R.G.O. is the beacon source and detector: one photon bundle is imagined to reach historical witnesses, while a separate bundle carries scene light to the detector. No ordinary-matter vehicle crosses the route. This appendix develops the field and photon-path requirements, then compares them with wormhole and two-bubble models for an optional physical-transit branch. Finite-hull examples use the 7.22 m A.R.G.O. drawing only as a scale proxy, not as an endoscope design.

The two-bubble paper follows a test traveler through two separate regions of curved space-time; it does not build or control a saucer. The wormhole benchmark gives a finite hull crossing, but its source is an unstable phantom field and its mouth clocks require a multi-millennial relativistic history. A synchronized, finite-formation wormhole also cannot exit before its anchor mouth exists. In the 5,000-year, $0.8c$ mouth-profile example, the offset takes about 42,945 exterior years and 14,581 light-years of total mouth travel; an uncrewed precursor could supply that history only if the pair and its ancient anchor are already part of the spacetime. The calculations expose what the fiction must supply; neither route is a buildable drive.

The pages below use advanced equations. In short: each photon path must be continuous and null in the chosen geometry, the guide must provide the required global event connection, and photons must clear the modeled matter and radiation environment. A.R.G.O.'s clock keeps moving at home. If the math or data cannot answer one of these questions, we mark it as an open problem. The optional physical endoscope adds a timelike route, finite-body dynamics, and collision screening.

**Status:** Conditional general-relativistic reference model for simulation design. This is a critical synthesis and extension of published metrics, not a new solution to Einstein's equations, an engineering proposal, or evidence that time travel is physically realizable.

## Summary

This appendix first specifies the lead photon-guide mission: its metric, chronological event map, outbound illumination, scene return, and witness-visible light must all be solved as continuous null paths. It then compares physical-transit models. The two-bubble example is a published CTC for a test traveler, not an endoscope design. The wormhole pilot uses an exact Ellis throat metric, a finite-body crossing proxy, and a relativistic mouth-clock offset, then computes source density and precursor excursion. Those results apply only to the optional material branch; the phantom source is unstable, the moving-mouth history is not a solved dynamic wormhole, and Earth interception remains open. The Star story does not give a measured date or unique object identity, so those remain scenario ranges.

## Lead mission: the photon guide reaches the past

The reference mission is explicit: **an organized dark-sector configuration evolves continuously and gravitationally lenses photons; the story calls this configuration the “endoscope.”** It is not a material pipe. In the gravity-only model adopted here, dark matter acts through its gravitational contribution to the metric; it does not absorb, store, emit, or transport light. This transparency is part of the model, rather than a claim that all conceivable dark-sector particles must have exactly zero electromagnetic coupling. One A.R.G.O.-emitted beacon bundle is hypothesized to reach historical witnesses; a distinct bundle is supposed to carry scene information to the present detector. In each local region the photons follow future-directed null geodesics of one metric. Ordinary lensing can change their directions and travel times but cannot connect a present emission with an earlier witness or make ancient photons newly available to a present receiver. The lead model therefore requires one global Lorentzian geometry with chronology violation. A nonlocal signal law would be a separate alternative, not an extra steering term silently added to this gravitational-lensing model. The “journey” is the hypothesized evolution of the dark-sector stress-energy, not a conventional probe trajectory. The older epoch is only a target label until a complete solution establishes the relevant event relations; if the witness event can also reach the present A.R.G.O. event by an ordinary future-directed timelike path, the combined route is a closed timelike curve and needs a global consistency rule.

**The current Bethlehem navigation benchmark fails its global Earth-collision/source check.** The 300-second continuous curve clears the local spherical-Earth model and reaches its assumed 10 km-above-site endpoint in the Minkowski covering chart, but the chronology comes from an imposed timelike spacetime-translation quotient. At the nominal 17 October 6 BCE placeholder, the deck image of the endpoint lies 1,563 km inside the present-Earth spherical proxy and the modeled Earth-site velocities differ by 13.1 km/s. That mismatch is date-sensitive, so it is not the decisive rejection by itself: a scan over the candidate 6 BCE year reduces the best endpoint velocity mismatch to 0.167 km/s, but under the same fixed translation the Earth geocenter's position match then misses by as much as 1.265 million km across a one-year interval. Separately, a 720-phase sweep of the ancient Earth's unknown rotation leaves the translated 10 km-high endpoint inside the present-Earth proxy at every phase; a bound between samples certifies at least 1,544 km of penetration. A constant translation cannot map these changing Earth states and finite worldtube to a smooth periodic source. The local 300-second path clearance therefore does not rescue the global route. See the [mission audit](./_static/bethlehem-quotient-ship-mission.json), [date/velocity scan](./_static/earth-quotient-tangent-scan.json), [annual worldline scan](./_static/earth-quotient-worldtube-scan.json), and [`solve_bethlehem_quotient_ship_mission.py`](../scripts/solve_bethlehem_quotient_ship_mission.py). Together they reject this quotient embedding as a Bethlehem navigation solution under its stated proxy assumptions and establish no sighting. A replacement must solve a single sourced global metric, map the complete Earth/witness worldtube consistently, and test collision clearance in the quotient spacetime rather than only along one covering-space segment.

**Does a boost rescue the quotient?** A Lorentz boost is the natural next freedom because it can map one Earth four-velocity to another at a selected event. A first-order, low-relative-speed screen fits the annual deck-displacement data to a constant drift. If that drift is chosen to match the center-event tangent ($5.57\times10^{-7}c$), the maximum annual position residual grows to $2.90$ million km. The least-squares drift reduces the maximum residual to $999{,}000$ km, but differs from the center-tangent-matching drift by $0.121$ km/s. Thus no *single linear drift* both matches the chosen tangent and closes this paired annual worldline. This is not an exact no-go for an affine Lorentz quotient: the calculation does not transform the time coordinate or solve for new event pairings. The [reproducible first-order screen](../scripts/audit_affine_boost_earth_quotient.py) and [JSON output](_static/earth-quotient-affine-boost-screen.json) identify the next calculation precisely: apply a full 4D Poincaré isometry to the sampled Earth worldline, solve its transformed-time intersections with the reference worldline, then compare positions, four-velocities, and accelerations over the full interval. Until that test closes and the translated Earth body clears the ship's finite worldtube, the boost quotient remains a mathematical option, not a navigable route.

### What standard collisionless dark matter can and cannot source

The least speculative gravity-only starting point is collisionless matter described by a nonnegative distribution function $f(x,p)$ on the future mass shell. Its coupled equations are the Einstein–Vlasov system,

$$
G_{\mu\nu}+\Lambda g_{\mu\nu}
=\frac{8\pi G}{c^4}\left(T^{\rm Vlasov}_{\mu\nu}+T^{\rm other}_{\mu\nu}\right),
\qquad
p^\alpha\frac{\partial f}{\partial x^\alpha}
-\Gamma^i{}_{\alpha\beta}p^\alpha p^\beta
\frac{\partial f}{\partial p^i}=0,
$$

where the second equation transports particles along geodesics and $T^{\rm Vlasov}_{\mu\nu}$ is their momentum-weighted stress-energy. Up to the conventional mass-shell measure and normalization,

$$
T^{\rm Vlasov}_{\mu\nu}(x)=\int f(x,p)\,p_\mu p_\nu\,dP.
$$

This is not yet an initial-value problem: a density profile by itself is insufficient. On a spacelike initial slice, one must give the spatial metric $h_{ij}$, extrinsic curvature $K_{ij}$, and a nonnegative phase-space distribution $f$, with the gravitational data satisfying the Einstein constraint equations. In units $c=1$, using $K_{ij}=-\tfrac12\mathcal L_n h_{ij}$, these include

$$
{}^{(3)}R+K^2-K_{ij}K^{ij}=16\pi G\,\mathcal E+2\Lambda,\qquad
D_j(K^{ij}-h^{ij}K)=8\pi G\,\mathcal S^i,
$$

Here $n^\mu$ is the future unit normal to the slice, $n_\mu n^\mu=-1$, and $h^\mu{}_\nu=\delta^\mu{}_\nu+n^\mu n_\nu$ is the spatial projector; $h_{ij}$ is its induced metric. Define the total energy density and momentum density by

$$
\mathcal E=T^{\rm total}_{\mu\nu}n^\mu n^\nu,\qquad
\mathcal S_i=-h_i{}^\mu T^{\rm total}_{\mu\nu}n^\nu,\qquad
\mathcal S^i=h^{ij}\mathcal S_j.
$$

The right-hand side includes all source sectors exactly once, with interactions balanced between sectors. Evolve this constrained data with the coupled Einstein–Vlasov equations; do not prescribe the later dark-matter density independently at each time. Under the standard hypotheses, the data determine a unique maximal globally hyperbolic development up to isometry. If that development has a Cauchy horizon, an extension beyond it is not in general fixed by the original data; an extension may be nonunique or fail to have the required regularity. The chronology-changing branch then needs explicit global extension and self-consistency conditions and a complete stress-energy source wherever the extension is defined. Satisfying the local constraints is necessary, but does not establish that such data evolve into a lens, a chronology horizon, or a usable photon route ([Chruściel, *On the Existence of a Maximal Cauchy Development*](https://arxiv.org/abs/1309.7591)).

For any null vector $k^\mu$,

$$
T^{\rm Vlasov}_{\mu\nu}k^\mu k^\nu
=\int f(x,p)\,(p_\mu k^\mu)^2\,dP\ge 0.
$$

This is a useful source test. Standard collisionless dark matter can curve spacetime and gravitationally lens photons, but it supplies nonnegative null energy; it does not make photons into cargo, and its phase-space distribution cannot be prescribed as an arbitrary moving lens independently of its geodesic evolution. The equations do **not** prove that every spacetime containing closed timelike curves is impossible. They do show that simply naming a conventional dark-matter clump as the temporal engine supplies neither the chronology-changing metric nor a mechanism for forming it.

The Gödel solution, discussed below, is an important counterexample to any claim that positive-energy matter rules out every CTC spacetime. Its homogeneous dust-plus-cosmological-constant geometry is globally chronology-violating, but it is not a localized drive, and its dust geodesics are not closed. The Einstein–Vlasov inequality above is therefore a source constraint on ordinary collisionless matter and on specified local formation scenarios—not a universal theorem against all chronology-violating geometries.

For this book, “the endoscope travels” must mean that the stress-energy support $\mathcal W_{\rm DM}=\operatorname{supp}(T^{\rm DM}_{\mu\nu})$ has a continuous history through the solved spacetime and reaches the selected earlier scene region. A single center-of-mass track is not generally defined for an extended relativistic field without choosing a slicing and centroid rule, so the navigation object is the evolving support and its full stress-energy—not a drawn line. In the collisionless Vlasov model, define the particle-number current by

$$
N^\mu(x)=\int_{\mathcal P_x}f(x,p)\,p^\mu\,dP_x.
$$

With the invariant mass-shell measure and no particle-creation or annihilation term, the Vlasov equation implies $\nabla_\mu N^\mu=0$: the particle flux through the boundary of any regular spacetime region balances, so the cloud cannot simply switch on at the target. Individual particles move locally on future-directed timelike trajectories; any earlier exterior-date label must come from the global CTC geometry, not from locally reversing particle motion. A controlled model may exchange four-momentum with its mediator while conserving total stress-energy, but it still needs a continuous phase-space solution. The field is the proposed traveler; photons are only guided by its curvature and are not absorbed or carried by it.

**Control is not contained in the collisionless baseline.** The geodesic Vlasov equation above describes freely falling dark-matter particles; it contains no actuator that can steer them into a selected lens profile. The candidate scalar model below supplies one explicit interaction ansatz: a conformal dark-matter coupling, its forced phase-space transport equation, and the equal-and-opposite stress-energy exchange with the scalar and actuator. That model closes the local bookkeeping at the action level, but it does not yet solve for initial data, a controllable cloud, a viable actuator, or the chronology-changing geometry. Until those are supplied, the interactive lens can explore profiles but cannot claim those profiles are controllable trajectories.

In the book's gravity-only model, dark matter is transparent to light: it neither absorbs nor emits the photons. Its gravity can bend their paths, while the photons pass through the dark-matter distribution and continue along null geodesics of the resulting spacetime.

For radiative-transfer bookkeeping, distinguish material opacity from gravitational deflection. In a local frame, let $\kappa_{\rm abs}$ and $\kappa_{\rm sca}$ be the dark matter's absorption and direct electromagnetic-scattering opacities per unit mass, and let $d\ell$ be the ray's path-length increment in that frame. The adopted model sets both opacities to zero, so

$$
\tau_{\rm DM}^{\rm EM}=\int (\kappa_{\rm abs}+\kappa_{\rm sca})\rho_{\rm DM}\,d\ell=0,
\qquad \mathcal T_{\rm DM}^{\rm EM}=e^{-\tau_{\rm DM}^{\rm EM}}=1.
$$

This says the dark matter does not remove photons by material absorption or scattering; it does **not** say the observed image is unchanged. The metric can bend and focus the ray bundle, changing apparent position, magnification, travel time, and frequency. Gas, dust, plasma, and other ordinary matter can still give nonzero optical depth and must be included in the same ray calculation. This separation is useful in an implementation: integrate null geodesics and optical focusing in the metric, while keeping direct dark-matter extinction identically zero in this model.

The local-frame expression is a bookkeeping shortcut for a single-stream fluid description. A collisionless halo can be multi-stream and have no unique bulk rest frame; in that case compute any nonzero opacity from its phase-space distribution stream by stream. Here every stream has zero direct electromagnetic opacity, so the vanishing dark-matter optical depth is independent of the frame.

If chronology violation is required to form from an initially chronology-respecting, noncompact spacetime through a compactly generated Cauchy horizon, Hawking's classical analysis requires violation of the averaged weak energy condition on that horizon; this is a conditional source constraint, not a general ban on closed timelike curves. For a linear scalar quantum field initially in a Hadamard state, Kay, Radzikowski, and Wald prove a more specific result: at base points of a compactly generated Cauchy horizon, the extended two-point function ceases to have the local Hadamard form, so the usual renormalized stress-energy tensor is singular or undefined there. This obstructs the semiclassical calculation needed to test backreaction at those points; it does not prove that every chronology-violating geometry has this horizon or pathology ([Hawking, 1992](https://doi.org/10.1103/PhysRevD.46.603); [Kay, Radzikowski & Wald, 1997](https://arxiv.org/abs/gr-qc/9603012)). The book's flat timelike quotient evades this formation question only by imposing a CTC-containing topology from the outset. It is not a localized dark-matter solution or a model of how A.R.G.O. could create the topology.

The computable dark-sector task is therefore sharper than “draw a conduit.” Choose a particle or field theory and initial/boundary data; evolve its stress-energy and metric self-consistently; verify conservation and stability; then integrate one future-directed Maxwell solution from the A.R.G.O. beacon to all witness worldlines and a separate scene-photon solution back to the detector. The witness channel must have $W_i\in J^+_g(S)$ in that global metric even though $W_i$ is earlier in the ordinary Earth-date chart. If this link plus $W_i\ll S$ is present, the complete solution contains a closed causal curve and must specify its global field and radiation consistency conditions. A lens equation or a fitted density profile alone cannot pass this test. The Einstein–Vlasov formulation and its phase-space stress tensor are described by Andersson and Korzyński ([2019](https://arxiv.org/abs/1910.12152)); NASA summarizes the observed distinction between dark matter's gravitational lensing and its lack of ordinary electromagnetic absorption ([NASA](https://science.nasa.gov/dark-matter/)).

The model has distinct field and photon stages: the dark-sector distribution is hypothesized to evolve under field equations, while photons follow null geodesics of the resulting metric. A candidate A.R.G.O. beacon emitted at $S$ is required to meet each historical witness world-tube at $W_i$. That witness-bound beacon is not automatically an image-return signal. If A.R.G.O. illuminates a scene event $P$, the outbound illumination, material interaction at $P$, and return bundle to receiver event $R$ are separate parts of the boundary-value problem. For a natural sky image, specify an astronomical photon-emission event $E$ and require the same continuous ray to follow $E\to P\to R$, where $P$ is its crossing event in the historical observing region; do not create a new photon at $P$. Natural scene light needs its emission event, source direction, and path through $P$. In the gravity-only model used here, dark matter neither emits, absorbs, scatters, detects, stores, nor transports photons; its stress-energy contributes to the metric, which determines the paths of photons that already exist. Gas, dust, plasma, and other ordinary matter may absorb or scatter light and must be modeled separately. The witness path is impossible in an ordinary globally hyperbolic lensing spacetime when $W_i$ lies outside $J^+(S)$. For a specified crossing event $P$ and receiver event $R$, merely having $P\in J^-(R)$ is not enough to establish an optical return: the solver must integrate a future-directed null geodesic through $P$ to $R$ and back-propagate the complete ray to a physical photon-emission event $E$, verifying time orientation, endpoint four-velocities, source spectrum, and local sky direction at $P$. This explicit ray condition remains essential in a chronology-violating geometry, where ordinary date labels do not determine causal reachability. These paths are not established by the present lens calculator. The field evolution and every proposed photon path must arise from one metric and boundary/initial data; source, any scattering interaction, frequency shift, intensity, bandwidth, and noise must be calculated. A.R.G.O. is the beacon source, optional illumination source, and image detector.

**A lens is not a luminous object.** In this gravity-only model the dark-sector field cannot be seen directly; its optical signature is a change in light from background sources, such as altered apparent positions, magnification, or multiple images. Geometric-optics propagation preserves phase-space brightness along a ray: in vacuum, $I_\nu/\nu^3$ is invariant. If $g=\nu_{\rm obs}/\nu_{\rm em}$, the corresponding bolometric specific intensity transforms as $I_{\rm bol,obs}=g^4I_{\rm bol,em}$; in a static lens with no net endpoint frequency shift, lensing alone preserves surface brightness. A lens can increase a source's received flux by changing its apparent solid angle or making multiple images; it cannot turn an optically dark mass distribution into a glowing patch, nor amplify the specific intensity arbitrarily. To make a self-contained bright UFO-like pattern, specify a separate electromagnetic beacon source and solve for the wavefronts it sends to each witness. The model must then predict angular extent, brightness, spectrum, polarization, motion, duration, and parallax from the same source and metric. A point beacon seen by one observer is not evidence of a saucer-shaped image, and a lensing distortion of background stars is not a luminous hull. Dark matter does not absorb or emit the photons in either case ([NASA overview of dark matter and lensing](https://science.nasa.gov/dark-matter/)).

The radiative-transfer calculation must therefore follow the photon bundle, not just its central ray. Let $\lambda$ be an affine parameter on a fiducial null geodesic, normalized so the source-frame photon energy is one, and parallel-transport an orthonormal two-vector screen basis $e_A^\mu$ along it. With the curvature convention fixed by the projected geodesic-deviation equation, a neighboring-ray separation $\xi^A$ obeys

$$
\frac{D^2\xi^A}{d\lambda^2}=\mathcal R^A{}_B\xi^B,
$$

where $k^\mu=dx^\mu/d\lambda$ and $\mathcal R_{AB}=e_{A\mu}R^\mu{}_{\nu\rho\sigma}k^\nu k^\rho e_B^\sigma$ for that convention. Define the $2\times2$ Jacobi map $\mathcal D^A{}_B$ by $\xi^A(\lambda)=\mathcal D^A{}_B(\lambda)\,\delta\theta^B$, where $\delta\theta^B$ is a small change in launch angle at the source; then integrate

$$
\mathcal D''{}^A{}_B=\mathcal R^A{}_C\mathcal D^C{}_B,
\qquad
\mathcal D(\lambda_s)=0,\qquad
\mathcal D'(\lambda_s)=I.
$$

Away from conjugate points, the image solid angle and source area are related by $\det\mathcal D$; magnification is a ratio to the corresponding reference beam, not simply $1/\det\mathcal D$ without a normalization and endpoint convention. A later zero of $\det\mathcal D$ is a caustic/conjugate point, where point-source geometric-optics magnification formally diverges and the finite-source or wave-optics problem must replace the point-ray approximation. Thus the endoscope design has two distinct navigation outputs: a null-geodesic boundary hit and a finite-source transfer map with predicted flux and apparent shape. A central-ray hit alone proves neither a visible point nor a saucer image. At a caustic, finite source size and diffraction regularize the ideal divergence; the dark matter still contributes only through the metric in this model.

Dark matter's gravity can bend photon paths, as observed gravitational lensing demonstrates. But a gravitational lens changes direction and travel time within the causal structure; it cannot by itself map a present emission to an earlier event. The lead guide must therefore derive a chronology-changing geometry in which the future-directed null path $S\to W$ exists. A.R.G.O.'s hull need not take the route: the lead mission sends light while the observatory stays home. But general relativity does not make a gravitational corridor intrinsically photon-only. Photons follow null curves and freely falling massive test bodies follow timelike curves in the same metric; the existence of a null route neither certifies a safe, finite-hull trajectory nor forbids every matter trajectory through that region ([Tong, *General Relativity*, §1](https://www.damtp.cam.ac.uk/user/tong/gr/grhtml/S1.html)). To make the conduit accessible to photons but fundamentally inaccessible to matter would require an additional, explicitly modeled interaction or boundary condition. A conventional two-mouth wormhole is analyzed below as one comparator, not assumed to be the guide's design.

#### Ordinary lensing scale: a calculable control, not a time machine

Before proposing a specially organized dark sector, compare it with the weak-field point-mass lens. For impact parameter $b$ much larger than the lens's Schwarzschild radius, the leading deflection is

$$
\hat\alpha\simeq\frac{4GM}{bc^2},\qquad \Delta t_{\rm Shapiro}\sim\frac{2GM}{c^3}\ln\!\left(\frac{4r_1r_2}{b^2}\right),
$$

where the second expression is the leading logarithmic scale for source and receiver distances $r_1,r_2\gg b$ (its additive constant depends on the chosen endpoints). A one-solar-mass lens at one astronomical unit gives about $0.008$ arcsecond of bending. With source and receiver each about 1 AU from a solar-mass lens and a grazing impact parameter $b=R_\odot$, the same approximation gives a Shapiro delay of about $120$ microseconds. Conversely, one degree at $b=10^{12}$ m requires a point-lens mass of about $2.95\times10^6 M_\odot$; its Schwarzschild radius is about $8.7\times10^9$ m, so this is within the weak-field scale ordering, though it is plainly a massive compact-object benchmark, not a proposed dark-matter clump. These estimates show how to size an ordinary lens and its delay. Even a large Shapiro delay is a positive travel-time delay in this control geometry; it is not a path to an earlier event. No finite ordinary lensing mass changes the causal order of events in a globally time-oriented, stably causal spacetime. The endoscope must therefore do more than create a large deflection or delay: it must supply a metric without a global time function and an actual future-directed null geodesic from the present beacon event to the earlier witness event. The point-mass formula is only a screen; an extended dark-matter configuration requires solving the metric and ray equations from its density and velocity distribution ([standard point-lens deflection](https://ned.ipac.caltech.edu/level5/Blandford/Blandford3_2.html)).

### Lead causal model: one metric, no independent nonlocal signal

Use one four-dimensional Lorentzian metric $g_{\mu\nu}$ for the dark-sector source, A.R.G.O.'s electromagnetic field, and the witness-bound light. With no direct photon–dark-matter coupling, the electromagnetic field obeys the local Maxwell equations in that metric, and its geometric-optics limit consists of future-directed null geodesics. The historical appearance is possible in this lead model only if the global metric contains the required chronology-violating connection; for Earth-bound $S$ and $W$, the ordinary return $W\ll S$ then closes a CTC. This keeps local propagation continuous and lets the same metric determine the event map, redshift, and lensing.

#### What the historical witness actually sees

For the reference “be the UFO” mission, define the primary sighting as **A.R.G.O.-emitted beacon photons received by a witness at event $W$**. The chronology-changing connection must put $W$ on a future-directed null branch from the present emission event $S$ in the complete spacetime. A.R.G.O. and its crew can remain at the receiving station: the routed electromagnetic field is the thing that reaches the witness. Call the apparition an image of the ship only if a finite-source transfer calculation predicts its angular extent and track; an endpoint match alone predicts neither.

**Do not conflate the ship's route with its light's route.** There are two ways for A.R.G.O. to become a historical sighting, and they require different geodesics:

| Architecture | What goes back to the historical epoch? | How the witness sees it | Required causal solve |
| --- | --- | --- | --- |
| Material A.R.G.O. | The finite ship worldtube follows a continuous future-directed timelike curve from the present-side departure event $S$ to a past-dated event $X$ in the global geometry. | At $X$, the ship emits or reflects light; ordinary future-directed photons then meet a witness at $W$. | Integrate the hull's full timelike worldtube, including departure, arrival, hazards, and any return loop. Separately solve $X\to W$ as an optical path. The witness-bound photons need not travel from $S$ to the past. |
| Home-based endoscope | No ordinary matter ship goes to $X$. The dark-sector source and its metric must provide an optical channel from A.R.G.O.'s present event $S$ to the historical witness event $W$, or a separately specified local field-to-light mechanism at $X$. | The witness sees the routed beacon or a pattern made by the target-side source. | For a routed beacon, solve a future-directed null path $S\to W$ in the chronology-violating metric. For target-side light, solve the control-field path, conversion/source, and ordinary $X\to W$ light path. Also solve any scene-return channel. |

This distinction changes the mission's central physics claim. The published two-bubble example constructs a continuous closed **timelike** geodesic for a test traveler; that is the right mathematical category for a material craft to be present at an earlier event, but it does not establish a null ray from the later departure event to that same event ([Shoshany & Snodgrass](https://arxiv.org/abs/2309.10072)). If the traveler is the visible A.R.G.O. hull, an ordinary local emitter or reflected background light can make it visible after arrival. If A.R.G.O. stays home, the photon-guide mission still needs its own $S\to W$ null solution. A timelike CTG must not be silently relabeled as a photon trajectory, and a plotted past-dated ship centerline is not a sighting until its finite hull is collision-clear and its source-to-witness light is calculated. The source paper's illustrative $U=0.75,\alpha=10,\omega=0.95$ fit reaches the selected 6 BCE Earth-center event after about 21,976.6 years of traveler proper time. A separate tuning in the existing sweep does reach that same event after 300 seconds: $U=0.9,\omega=0.999,\alpha\approx1.49\times10^9$. That is a real result of the prescribed 1+1 centerline formulas, not yet a viable short-time mission. Its first-leg separation is about 2,257 light-years, its average bubble-speed parameter is $3.35\times10^8c$, and the full mathematical loop takes about 2,031 traveler-years. The target is still Earth's center (a collision), and the added transverse path is not a full 3+1 geodesic. The [calibration sweep](./_static/two-bubble-clock-sweep.html) and [isolated-patch source audit](./_static/data/two-bubble-300s-source-audit.json) expose the trade and its limits.

#### What the five-minute centerline calibration costs

The 300-second number is obtained by tuning the profile parameter $\alpha$ until the modeled 1+1 test traveler reaches the chosen target point after 300 seconds of proper time. Re-evaluating the current target-state estimator and encounter solver gives $\alpha\simeq1.490571572\times10^9$ and average bubble-separation parameter $V\simeq3.350432258\times10^8c$. This fit targets Earth's **geocenter** at the selected 6 BCE placeholder. As a one-dimensional sensitivity check only, adding 6,388 km (Earth's radius plus 10 km) to the target coordinate along the model's existing axis changes the computed proper time from 300.000000000 s to about 299.999999997 s; this is not an overflight solution. The proposed transverse path has not been inserted into a combined metric, and its clock has not been independently integrated. The return-center time map reverses direction in the common chart. In the source construction, $dT/d\hat t<0$ is precisely the intended backward-time segment when the future-directed return-frame center speed satisfies $d\hat Z/d\hat t<-1/U$; that sign is not itself a pathology. It does, however, invalidate the monotone-time premise of the existing support-separation case split (`case_split_applicable=false`). A finite folded-time screen now samples both branches and finds more than 26,434 km sampled clearance between the return and outgoing 1 km supports; see the [support-screen report](./_static/data/two-bubble-tuned-folded-support-scan.json) and [reproduction script](../scripts/check_two_bubble_support_folded_window.py). This is encouraging but not a continuous proof: the root/extremum search and support-domain bounds are finite. The isolated transition audit additionally checks the centerline Euler-Lagrange equations in each native patch, tangent normalization, and a conservative positive-lapse bound, assuming an unspecified compact lapse shape satisfies $0\le s\le1$ inside the 1 km support. It obtains residuals below $5\times10^{-16}$, norm residual below $3\times10^{-15}$, minimum sampled lapse bound above $0.99988$, and independently reintegrates the centerline clock to 300.000000 s. This validates the local prescribed transition identities only; it does not certify the joined metric, global signature, or source. The [local geodesic report](./_static/data/two-bubble-300s-local-geodesic-audit.json) and [reproduction script](../scripts/audit_two_bubble_local_geodesic.py) make those assumptions explicit. At $\alpha\approx1.49\times10^9$, $U=0.9$, $\omega=0.999$, a 1 km support radius, and a 60-second, 2.01 km transverse ramp, the separate isolated-patch ADM constraint calculation gives a peak shift magnitude of about $6.71\times10^8c$. Its peak Eulerian energy density is about $-2.55\times10^{54}\,\mathrm{J/m^3}$ and the corresponding peak-magnitude slice integral is about $-3.15\times10^{63}\,\mathrm J$ for the return ramp. The outbound ramp gives about $-1.04\times10^{54}\,\mathrm{J/m^3}$ and $-1.29\times10^{63}\,\mathrm J$. These are constraint-derived values for **one isolated unit-lapse compact-support shift patch**, using the prescribed transverse center path; they exclude the other bubble, lapse transition, global joined metric, backreaction, and any candidate field that could supply the stress. The slice integral is not an ADM mass or a total drive-energy budget. The calibration is a mathematical 1+1 fit, not a result that A.R.G.O. can perform the trip.

| Channel | Photon events | What it can establish | What it still needs |
| --- | --- | --- | --- |
| Witness-visible beacon | $S\to W$ | A.R.G.O.'s emitted light arrives during the historical sighting | Source radiance and spectrum, the full null bundle/Jacobi map, redshift, atmosphere, and witness threshold |
| Lensed natural background | $Q\to W$ | Existing stars or other sources may appear displaced, split, or magnified | A real background source and its alignment; it does not make dark matter into a luminous saucer |
| Illuminated scene | $S\to P\to W$ | Ordinary material at $P$ could scatter A.R.G.O.'s light toward the witness | A material interaction and its scattering law; gravity-only dark matter supplies neither |
| Mind-view return | $P\to R$ | Scene photons can carry information back to A.R.G.O. | A separate future-directed null solution from the actual scene event to the receiver event |

In the adopted collisionless, gravity-only model, lensing redirects existing photons and conserves phase-space brightness ($I_\nu/\nu^3$ along a ray); magnification changes image solid angle and frequency, not the source's local emissivity. Thus the book's default UFO signature is the beacon channel, while the mind-view channel is a distinct return path. The current compact-time widget calculates idealized event connectivity only: it supplies no finite-source image, photon count, apparent shape, or probability of detection. A plotted ray is not yet a predicted sighting.

**Temporal-function rejection test.** Before integrating a candidate ray, ask whether its spacetime admits a smooth global time function $t$ whose gradient is timelike and oriented so that $t$ increases to the future. For any future-directed causal tangent $k^\mu$—including a photon tangent—such a function obeys

$$
\frac{dt}{d\lambda}=k^\mu\nabla_\mu t>0.
$$

Consequently, if $S\to W$ is a continuous future-directed null path, then $t(W)>t(S)$. If the same Earth worldline has $W\ll S$ in its ordinary event order, those two links cannot coexist in a spacetime with that global time function: the proposed solution must actually lose stable causality and contain a closed causal curve. A calendar or slider coordinate may label $W$ with an earlier year, but that label is not itself the global temporal function of the drive geometry. This test rejects a path before any image rendering; it does not construct the required chronology-violating metric ([Bernal & Sánchez](https://arxiv.org/abs/gr-qc/0401112)).

**ADM shift is not a time machine.** A common way to draw a moving spacetime pattern is the ADM form

$$
ds^2=-N^2c^2dt^2+h_{ij}\bigl(dx^i+\beta^i c\,dt\bigr)\bigl(dx^j+\beta^j c\,dt\bigr),
\qquad N>0,\quad h_{ij}>0.
$$

Here $N$ is the lapse, $h_{ij}$ is a positive-definite spatial metric on every $t=\mathrm{constant}$ slice, and $\beta^i$ is the shift. The inverse metric obeys $g^{\mu\nu}(\partial_\mu t)(\partial_\nu t)=g^{tt}=-1/(N^2c^2)<0$: the gradient of $t$ is timelike. If this decomposition covers the full relevant spacetime with a continuous future orientation, $t$ is a global time function, and every future-directed photon satisfies $dt/d\lambda>0$. The shift may be large, spatially structured, or time-dependent; none of those facts alone permits a past-dated arrival. This is an exact causal statement, not a weak-field approximation. A past-sighting solution must fail to admit this kind of global spacelike slicing somewhere, and must then exhibit the actual future-directed $S\to W$ null ray and its closed causal loop. A local lapse collapse or a coordinate shift that makes a plotted cone look tilted is not sufficient. The standard unit-lapse single-bubble ansatz has precisely such spacelike $t$ slices, so its shift does not make it a time machine; this conclusion does not apply to the separate two-bubble global construction, whose chronology must be checked from its full joined metric.

**Computable negative control.** The accompanying [`check_temporal_function_gate.py`](../scripts/check_temporal_function_gate.py) implements this first rejection gate for flat spacetime and a static, weak-field point-mass lens scale. It sets the launch coordinate time to zero, the requested historical endpoint to $t_W=-\Delta t_{\rm past}$, and compares that event with the control model's positive future null-flight time. The [reproducible one-light-year/one-year-past result](./_static/temporal-function-gate.json) uses an illustrative $10^{14}\,\mathrm{kg}$ lens at a $10^6\,\mathrm{m}$ impact parameter. For the point-mass screen it reports the approximate Shapiro delay

$$
\Delta t_{\rm Shapiro}\simeq\frac{2GM}{c^3}\ln\!\left(\frac{4r_1r_2}{b^2}\right),
\qquad
\epsilon_{\rm weak}=\frac{GM}{bc^2}\ll1,
$$

where $r_1,r_2$ are endpoint distances from the lens and $b$ is the impact parameter. The delay is added to the positive flat null-flight time; it is not subtracted from the emission date. The script is a diagnostic, not a ray tracer: its point-mass expression is a near-alignment scale estimate, and it makes no claim about a strong-field or chronology-violating metric. For example, the one-light-year/one-year-past default must be rejected before image fitting. A successful mission solver must replace this control with a specified global metric and time orientation, then integrate the geodesic boundary-value problem below. Even finding a metric without a global time function is only necessary: the actual null ray, source, endpoint, and loop-consistency conditions still have to be solved.

(local-chronology-formation-source-gate)=
### Local chronology-formation source gate

A second, conditional check applies if the endoscope is meant to *create* its chronology-violating region from regular data on a noncompact, chronology-respecting initial surface. Within classical Einstein gravity, Hawking's 1992 argument applies when causality violation develops to the future of that surface and the resulting future Cauchy horizon is compactly generated. His paper states the result as a violation of the **averaged weak energy condition** on that horizon. In the proof, assuming the pointwise WEC ( $T^{\rm total}_{\mu\nu}v^\mu v^\nu\ge0$ for every timelike $v^\mu$ ) yields a contradiction for the noncompact initial-surface case. Keep these two statements distinct: the theorem's reported source requirement is averaged, while pointwise WEC is the stronger hypothesis used in the argument. In the related compact-initial-surface case he analyzes, WEC forces zero horizon convergence and shear, so matter, information, and observers cannot cross it. A bounded device in an otherwise ordinary universe should test the compact-generation hypothesis explicitly rather than assume it. Collisionless positive-mass dark matter satisfies the pointwise WEC and NEC, so its contribution cannot supply negative averaged energy; it cannot be the sole source for this particular local-formation scenario in classical GR. The model must calculate the total stress-energy averaged over the relevant horizon generators, including the mediator, actuator, electromagnetic field, and any other sector, or demonstrate that the horizon or initial-data assumptions differ. It could instead posit chronology violation already present before the selected initial surface. That last option changes the mission premise: in Hawking's local-formation setup, a chronology-violating region that forms after an initial slice cannot provide a route into events before that slice. For a 6 BCE target, the geometry must therefore already have the required global causal structure at or before the target event, or the model must state which theorem hypothesis it changes. This is not a universal ban on CTC spacetimes: it does not cover every non-compactly-generated horizon, singular or noncompact-origin solution, compact cosmological initial surface, or quantum-gravity completion. Even where the classical condition is evaded, the quantum-state, stress-energy, and backreaction gates below remain ([Hawking, “Chronology protection conjecture”](https://doi.org/10.1103/PhysRevD.46.603)).

#### A numerical source diagnostic on the candidate horizon

The averaged-condition gate cannot be checked from a density plot or the dark-matter component alone. Once a candidate metric supplies a compactly generated Cauchy horizon, choose a null generator with affine tangent $k^\mu=dx^\mu/d\lambda$ and fix its normalization at a stated reference event. For the twist-free null congruence of that horizon, the Raychaudhuri equation and Einstein equation give

$$
\frac{d\theta}{d\lambda}=-\frac{1}{2}\theta^2-\sigma_{\mu\nu}\sigma^{\mu\nu}-\frac{8\pi G}{c^4}T^{\rm total}_{\mu\nu}k^\mu k^\nu,
\qquad
\mathcal I_{\rm null}[\lambda_a,\lambda_b]\equiv\int_{\lambda_a}^{\lambda_b}T^{\rm total}_{\mu\nu}k^\mu k^\nu\,d\lambda
=-\frac{c^4}{8\pi G}\left[\theta_b-\theta_a+\int_{\lambda_a}^{\lambda_b}\left(\frac{1}{2}\theta^2+\sigma_{\mu\nu}\sigma^{\mu\nu}\right)d\lambda\right].
$$

Here $\theta$ is the generator expansion and $\sigma_{\mu\nu}$ its shear. Record this null-generator integral as a separate geometric diagnostic; do not silently rename it the theorem's averaged WEC. The actual horizon, generator interval, affine normalization, endpoint expansion, shear, and total source must come from the solved metric. Decompose the integral by source sector and show that the sum matches the curvature-derived value. Collisionless Vlasov matter contributes $T^{\rm dm}_{\mu\nu}k^\mu k^\nu\ge0$ pointwise, so any negative total contribution must be supplied by another explicitly modeled sector and survive its energy, momentum, stability, and backreaction checks. Without a candidate horizon and metric, this remains a calculation contract, not a numerical estimate.

The book's helical Misner-quotient comparison is a useful negative control. Its chronology horizon is locally flat, so $G_{\mu\nu}=0$ and $T^{\rm total}_{\mu\nu}=0$ there; for the transverse parallel generator bundle, $\theta=0$ and $\sigma_{\mu\nu}=0$, giving $\mathcal I_{\rm null}=0$ on every segment even though the imposed quotient creates closed null orbits at the horizon and CTCs beyond it. This does not contradict Hawking's conditional local-formation result: the quotient starts with the chronology-changing global identification already built in, rather than deriving it from regular data on a noncompact chronology-respecting initial surface. It demonstrates why a route-level CTC calculation and a source-formation calculation are separate gates.

**Worked event map in the quotient toy.** The interactive route calculator's default beacon example uses dimensionless Milne coordinates $R=2\sqrt{T}$ and rapidity $\eta=\tfrac12\ln T+\tfrac12\Delta\psi$, with covering coordinates $X=R\cosh\eta$ and $ct=R\sinh\eta$. Taking $T_S=1$, $T_W=4$, $\Delta\psi=0$, and beacon winding $n=0$ gives $S=(X,ct)=(2,0)$ and $W=(5,3)$. Therefore $\Delta X=c\Delta t=3$: the beacon segment is a continuous future-directed null path in the covering space. With return winding $k=1$, the source image has $\eta=\pi$, hence $S_1=(2\cosh\pi,2\sinh\pi)\simeq(23.184,23.097)$. From $W$ to $S_1$, $\Delta(ct)=20.097>0$ and $\Delta X^2-\Delta(ct)^2\simeq-73.254$, so the return segment is future-directed timelike, with proper time $\Delta\tau\simeq8.559L/c$ if $L$ is the coordinate length scale. The quotient identifies $S_1$ with $S$, closing a causal loop. This makes the calculator's event test concrete; $T_S,T_W$ are model coordinates, not Earth dates, and $L$ has no calibrated relationship to 6 BCE. The example supplies neither a dark-matter source nor an Earth embedding, but it is a useful unit test for a future route solver.

An alternative nonlocal signal theory would replace, not supplement, this GR ray rule. It would need its own propagator with specified support outside the metric's ordinary causal future, plus field equations, stress-energy exchange, stability, and a loop-consistency prescription. Without those, inserting a past-supported response by hand is an assumed signal shortcut, not a result of the dark-matter lens. Do not combine that shortcut with a GR null-geodesic solution as though they were one mechanism.

### Numerical contract for the A.R.G.O. beacon path

The minimum ray-tracing problem is a boundary-value problem on one declared spacetime, not a distance divided by a chosen speed. Supply (1) a metric $g_{\mu\nu}(x)$ and time orientation over the full ray domain, generated by the dark-sector and ordinary stress-energy; (2) A.R.G.O.'s timelike worldline $z_A^\mu(\tau_A)$, launch event $S=z_A(\tau_S)$, and source tetrad; (3) each candidate witness world-tube $z_i^\mu(\tau_i)$ or its uncertainty region; and (4) the beacon's emitted spectrum, radiance, pulse envelope, temporal and spatial coherence (or mode statistics), and allowed launch directions in A.R.G.O.'s local frame. Convert historical source records into event windows using a declared epoch scale and observer model; do not insert the date difference as a path length or clock offset.

For an Earth-bound witness, build that world-tube from the Earth-center worldline plus a local site state in the same frame:

$$
\mathbf{x}_i(t;\boldsymbol\theta_i)=\mathbf{x}_\oplus(t)+R_\oplus(t;\boldsymbol\theta_i)\,\mathbf r_i,
\qquad
\boldsymbol\theta_i=(t_i,\varphi_i,\lambda_i,h_i,\psi_\oplus,\mathbf v_{\rm local},\ldots),
$$

where $\mathbf r_i$ is the site vector in Earth-fixed coordinates, $R_\oplus$ rotates it into the declared inertial frame, and $\boldsymbol\theta_i$ collects the uncertain event time, latitude, longitude, elevation, ancient Earth orientation, and local witness motion. The corresponding four-velocity and local sky tetrad are required to calculate the reception direction and frequency. If the record does not determine these parameters, solve for intersection with the resulting observer-region world-tube and report a family or bound of possible receptions; do not choose the member that best matches the desired ray. Astrarium's current [`earth-worldline-intercept` source](../scripts/estimate_earth_worldline_intercept.py) and [data artifact](./_static/earth-worldline-intercept.json) provide DE441 Earth-center states plus a local constant-velocity/constant-acceleration Galactic approximation. Their own limits exclude ancient Earth orientation, a topocentric witness worldline, and a photon path. They are navigation inputs for the centerline only, not a solved Bethlehem observer trajectory.

The site position and the site's sky orientation have different precision requirements. At the artifact's 6 BCE placeholder, the geocenter is about 1.6435 light-years from the reference geocenter in its declared frame. Within this kinematic coordinate aid, an Earth-radius site offset then subtends at most about $8.5\times10^{-5}$ arcseconds, so a geocenter intersection is a useful coarse spatial screen at that scale. If both the target and reference events are allowed to be independent surface sites, their endpoint-separation vector has a conservative two-radius bound of 12,756.274 km, or about 1.69e-4 arcseconds at this distance in the same inertial-coordinate estimate; the one-site bound is about 8.46e-5 arcseconds. This is only a coarse endpoint-position bound: it excludes uncertainty in the Galactic-motion approximation and does not predict the source direction in a witness’s local sky. It is not a sighting prediction: Earth's rotation and orientation set the observer's local horizon and sky tetrad, which determine whether the signal is above the horizon and what azimuth/elevation is reported. Since the reference narrative supplies no exact observation time, the ancient sidereal rotation phase is unconstrained; even with a modeled Earth pole, the navigator must sweep the admissible rotation-phase interval and report which phases put the ray above the local horizon. At each reception event, obtain the apparent sky direction in the witness's orthonormal frame as $s^{\hat i}=-c k^{\hat i}/(-u_W\cdot k)$ and compute altitude $h=\arcsin(s^{\hat i}e^{\rm up}_{\hat i})$, where $e^{\rm up}$ is the local outward vertical. A candidate is above the geometric horizon only when $h>0$; terrain, buildings, atmospheric extinction/refraction, and eye direction remain additional visibility conditions. Selecting one phase without observational evidence would manufacture a sightline. Keep the coarse Earth-intercept tolerance separate from the much stricter event, orientation, and angular-observation constraints.

For an affine parameter $\lambda$, integrate

$$
\frac{dx^\mu}{d\lambda}=k^\mu,\qquad
\frac{dk^\mu}{d\lambda}=-\Gamma^\mu{}_{\alpha\beta}k^\alpha k^\beta,\qquad
g_{\mu\nu}k^\mu k^\nu=0,
$$

with $k^\mu$ future-directed according to the supplied time orientation. The source boundary condition is $x^\mu(0)=z_A^\mu(\tau_S)$ and a null $k^\mu(0)$ inside the specified emitter's beam. In A.R.G.O.'s orthonormal source tetrad, parameterize a launch by a measured frequency $\omega_S$ and a unit direction $\mathbf n$:

$$
k^\mu_S=\frac{\omega_S}{c}\left(e^\mu_{\hat 0}+n^{\hat j}e^\mu_{\hat j}\right),\qquad
e^\mu_{\hat 0}=\frac{u_A^\mu}{c},\qquad
\delta_{\hat i\hat j}n^{\hat i}n^{\hat j}=1.
$$

The navigator's boundary-value search is over allowed pulse times $\tau_S$ and beam directions $\mathbf n$, with the source spectrum and aperture held to the stated hardware model. Before ray shooting, test whether any event in the witness uncertainty region lies in $J^+(S)$ for the candidate metric and its declared time orientation. If none does, reject the request: no future-directed causal path, and therefore no photon path, reaches that region. If the same Earth worldline also has $W_i\ll S$, an accepted $S\to W_i$ path closes a causal loop with its ordinary timelike return; the complete candidate must then solve the chronology-consistency problem. In particular, a globally hyperbolic or stably causal metric cannot pass this earlier-Earth-event gate. A past-dated chart label cannot change the causal-future test.

**Numerical interception problem.** With a fixed emission event $S$, use two local sky angles $(\alpha,\delta)$ to set the null launch direction, and solve for affine arrival parameter $\lambda_W$ and witness proper time $\tau_W$. The four-component endpoint residual is

$$
\mathcal R^{\hat a}(\alpha,\delta,\lambda_W,\tau_W)
=e^{\hat a}{}_{\mu}(z_W)\,\operatorname{Log}_{z_W}^{\mu}\!\left[x(\lambda_W;S,\alpha,\delta)\right]=0.
$$

Here $\operatorname{Log}_{z_W}(x)$ is the tangent at the witness event of the unique short connecting geodesic to the integrated endpoint, so this residual is used inside a convex normal neighborhood of a candidate hit. Evaluate it in the witness's orthonormal frame, scale its spatial and temporal components by the measured event covariance, and solve for all roots in the allowed pulse and event windows. If the reception event is fixed by an observation instead, vary the source proper time $\tau_S$ with $(\alpha,\delta,\lambda_W)$ and impose the same four endpoint equations. The initial wave-vector magnitude sets the emitted frequency; in vacuum geometric optics it does not change the ray path. Use continuation or multiple shooting when direct angular shooting becomes ill-conditioned near caustics or through chart transitions, and enumerate distinct branches. A solution counts as an interception only when the endpoint residual lies within the declared position-and-time uncertainty, the integrated tangent remains null and future-directed, and the ray stays inside the solved metric domain. The existing route calculator does not solve this boundary-value problem; its scalar range and $D/c$ timing estimate only define a candidate target-emission event.

For every candidate ray, report endpoint residuals in the local source and witness frames, null-invariant drift, time-orientation checks, convergence under step refinement, and any chart changes. A chart change is allowed; replacing an unintegrated segment by an endpoint jump is not. Where more than one null branch exists, enumerate the branches over the stated domain instead of selecting the one that best matches the story. Compute the measured frequency ratio from the endpoint four-velocities and ray tangent,

$$
1+z_i=\frac{[-u_A\cdot k]_S}{[-u_i\cdot k]_{W_i}},
$$

then propagate the beacon's photon budget and image transfer. Define $g_i\equiv\nu_{W_i}/\nu_S=(1+z_i)^{-1}$. In vacuum geometric optics, Liouville transport conserves $I_\nu/\nu^3$ along each ray, so corresponding emitted and received specific intensities obey

$$
I_{\nu_{W_i}}(W_i)=g_i^3 I_{\nu_S}(S),\qquad \nu_{W_i}=g_i\nu_S.
$$

This also gives a direct duration test. For neighboring wavefronts on one smooth image branch, the measured frequency ratio satisfies $g_i=d\tau_S/d\tau_{W_i}$, so a short emitted pulse maps locally to $d\tau_{W_i}=d\tau_S/g_i$. For finite pulses, integrate this relation along the emission-to-reception map and include any branch-dependent arrival-time delay; do not multiply the pulse duration by a redshift chosen independently of the ray. A branch with a caustic or a non-monotone source-to-arrival map needs a finite-source or wave-optics treatment, since one emission interval can produce overlapping or multiple arrival intervals. Thus the same solved geometry that predicts the witness's frequency also predicts the apparent flash duration.

This relates the emitter's spectrum to the witness's spectrum without giving the dark matter an absorption or emission role. Gravitational focusing changes the solid angle occupied by the image, so calculate received specific flux by integrating the transported intensity over the image solid angle obtained from the ray-bundle Jacobi map. Lensing magnification can increase the total flux by changing the apparent image area; it does not increase surface brightness independently of the frequency shift, and it does not create photons. Add the intensities of distinct image branches only when the source is mutually incoherent across those paths or their pulses do not overlap. For a coherent beacon, propagate complex field amplitudes and relative phases; interference depends on the source's mutual coherence at each inter-image delay and on overlap at the detector. Near caustics or when geometric-optics branches are not resolved, use finite-source or wave-optics transfer rather than summing ray intensities ([wave-optics treatment of lensing interference](https://academic.oup.com/mnras/article/431/2/1264/1448699)).

The optional optical estimate in estimate_sighting_wormhole_route.py does not yet perform that calculation. It reports an unlensed inverse-square reference and applies the --witness-lensing-magnification value as a user-supplied scalar to that flux. It has no metric-derived Jacobi map, image-area change, surface-brightness transport, caustic regularization, or finite-source image. Treat its irradiance and photon-flux outputs as conditional scale estimates only; they cannot establish that a witness would see the beacon or an extended A.R.G.O. image.

Dark-matter transparency does not make the entire route optically empty. Ordinary gas, dust, and plasma may absorb, emit, or scatter radiation. Along each solved null ray, evaluate their local frequency-dependent coefficients in the medium's rest frame. For invariant intensity $\mathcal I=I_\nu/\nu^3$ and affine parameter $\lambda$ increasing toward the observer, the transfer equation is

$$
\frac{d\mathcal I}{d\lambda}=\mathcal J-\mathcal A\mathcal I,
\qquad
\mathcal J=\sum_a\frac{j^{(a)}_{\nu_a}}{\nu_a^2},
\qquad
\mathcal A=\sum_a\nu_a\alpha^{(a)}_{\nu_a},
$$

where $a$ indexes ordinary emitting or absorbing media, $\nu_a$ is the frequency measured in medium $a$'s local rest frame, $j_{\nu_a}^{(a)}$ is its emission coefficient, and $\alpha_{\nu_a}^{(a)}$ is its absorption coefficient. In the pure-absorption limit, $\mathcal J=0$ and the invariant intensity is attenuated by $e^{-\tau}$, with $\tau=\int\mathcal A\,d\lambda$. Scattering requires its angular redistribution source term; treating all scattering as simple loss is valid only when scattered-in light is negligible. This adds material opacity to the existing gravitational redshift and focusing calculation without assigning absorption or emission to dark matter. Finally fold the predicted spectrum through atmospheric transmission, the eye or detector response, exposure time, sky background, and any calibrated witness photometry. The covariant transfer equation follows [RAPTOR, *Astronomy & Astrophysics*](https://doi.org/10.1051/0004-6361/201732149). A path that misses the witness world-tube, violates the null constraint, or has no finite transfer solution is a failed candidate, not a near-success.

Finally test chronology with the solved events. For the Earth-bound case, if the witness event can return to $S$ by an ordinary future timelike path, the beacon solution creates a closed timelike curve. State the rule that makes the coupled field, radiation, and detector state self-consistent around it, and solve that rule with the field equations. The existing route calculators do not yet meet this contract: they calculate endpoint timing or flat-space witness intersections, not a beacon geodesic in a chronology-violating, sourced metric.

### Optional material-probe comparator: the image-return leg must use the same throat map

This subsection belongs to the alternative mission in which a physical endoscope crosses a time-shifted wormhole. It is retained because the existing calculations quantify that candidate. It is not the dark-matter endoscope's lead mechanism: in the lead model the dark-sector stress-energy configuration evolves continuously and gravity guides photons; no ordinary probe or detector crosses the route.

Use the same convention as the stationary-ship optical channel below: home mouth $B$ is the lagging mouth at the present control event, and target-side mouth $A$ is the clock-ahead anchor. The probe enters $B$ at $S_B$ and exits $A$ at $P_A$. Its tip emits or reflects photons that reach a witness at $W$ by an ordinary future-directed null path. To return a view, the tip must also transport an optical field or encoded payload to $A$ at $Q_A$, where $Q_A$ is causally later than $P_A$ along the target-side worldtube. The throat's global solution then maps that payload event to a specific home-side event:

$$
R_B=\mathcal M_{A\to B}(Q_A),\qquad P_A=\mathcal M_{B\to A}(S_B).
$$

These are not independent date offsets: both maps come from one metric, mouth history, and throat identification. A passive lens alone does not carry scene information; specify whether the instrument sends collected photons through the throat or detects and re-encodes them, then include that carrier's worldline, energy, bandwidth, noise, and proper-time delay. The receiver event $R_B$ must intersect A.R.G.O.'s worldtube. If $R_B$ lies before $S_B$ on that worldtube, the route $S_B\to P_A\to Q_A\to R_B$ plus waiting along the receiver worldline closes a causal loop; if $R_B=S_B$, it closes at the control event. The full solution must test closure, tangent/state matching, and the selected chronology-consistency rule. If $R_B$ lies after $S_B$, the return is delayed, but the rest of the global geometry still needs a closed-curve search. If no valid $R_B$ exists, the endoscope may produce a sighting but cannot return its view. A throat's local traversability alone proves none of these outcomes.

This timing test also fixes the meaning of “will be sighted.” For every candidate witness, solve $P_A\to W$ as a future-directed null geodesic and report arrival event, apparent angle, spectrum, brightness, duration, and uncertainty. The witness's reception can be thousands of years after the lens event even while A.R.G.O. receives a different payload on a separate throat leg. Never identify the date of the sighting, the scene's date, and the image's arrival date without solving all three.

For the restricted flat-exterior comparator, the sighting-time equation makes the required clock lag explicit. Let $T$ be the common exterior inertial time after the mouth history is specified, let $\Delta_{\rm clock}>0$ mean that target mouth $A$ is ahead of home mouth $B$ at reunion, and let $\epsilon_{BA}$ be the target-mouth proper-time advance during the outbound crossing. Then

$$
T(P_A)=T(S_B)-\Delta_{\rm clock}+\epsilon_{BA},\qquad
T(W)=T(P_A)+\frac{d}{c},\qquad
\Delta_{\rm clock}=T(S_B)-T(W)+\frac{d}{c}+\epsilon_{BA},
$$

where the last two relations assume a stationary target-side emitter and witness at separation $d$. Thus a desired reception date $T(W)$ does not equal the target-side emission date: the emitter must act $d/c$ earlier, and the wormhole clock lag must cover both the control-to-witness date difference and the crossing advance. For a moving witness or curved exterior, replace $d/c$ with the null-geodesic/worldtube intersection time from the solved metric. This equation selects one candidate emission event; it says nothing about the derivative of the event map or a five-minute scan across many years.

#### Continuous twin-mouth history for the 6 BCE timing placeholder

The sign of the offset fixes which mouth must accumulate less proper time. Keep target-side mouth $A$ on its anchor worldline and let home mouth $B$ make a smooth out-and-back excursion, returning to A.R.G.O. with its clock behind $A$ by $\Delta_{\rm clock}$. In a flat exterior, with $T$ the inertial time and $\beta(T)=v_B(T)/c$, the kinematic clock lag is

$$
\Delta_{\rm clock}=\int_{T_i}^{T_f}\left(1-\sqrt{1-\beta(T)^2}\right)dT.
$$

This follows from $d\tau_B=dT\sqrt{1-\beta^2}$ while the stationary target anchor accumulates $d\tau_A=dT$. The time-shifted throat identifies equal mouth-clock readings; a photon entering lagging home mouth $B$ at the present control event can therefore emerge at an earlier event on target anchor mouth $A$. Making the target mouth the lagging mouth would reverse the signal direction and would not send a present home photon to the desired past event.

For a required offset $\Delta_{\rm clock}=2{,}030.9651$ years, the absolute exterior-duration bound for a prescribed peak-speed ceiling is

$$
T_f-T_i\ge\frac{\Delta_{\rm clock}}{1-\sqrt{1-\beta_{\max}^2}}.
$$

It follows because the integrand never exceeds $1-\sqrt{1-\beta_{\max}^2}$. The existing [`c2` mouth-history calculator](../scripts/estimate_smooth_wormhole_clock_offset.py) supplies one smoother, non-optimal profile with zero endpoint velocity and acceleration. Setting its zero net excursion relative to the home mouth's starting position gives:

| Peak speed | Exterior history | Home-mouth proper time | Maximum excursion from home | Total path length |
| ---: | ---: | ---: | ---: | ---: |
| $0.50c$ | 49,493.2 yr | 47,462.2 yr | 5,251.4 ly | 10,502.8 ly |
| $0.80c$ | 17,443.8 yr | 15,412.8 yr | 2,961.3 ly | 5,922.7 ly |
| $0.95c$ | 11,030.3 yr | 8,999.3 yr | 2,223.7 ly | 4,447.3 ly |

These are results for the chosen smooth velocity profile, not minimum travel times. For the $0.80c$ case, the general speed bound is 5,077.4 years, while this profile takes 17,443.8 years because it spends much of its history below peak speed. The profile's maximum proper acceleration is $6.02\times10^{-3}\,\mathrm{m\,s^{-2}}$ and its peak specific kinetic energy is $5.99\times10^{16}\,\mathrm{J\,kg^{-1}}$; neither includes the wormhole source or a propulsion system. The net-zero displacement is only B's excursion relative to its own start and return. It does not remove the ordinary separation between home and target mouths, and the one-dimensional path has no collision or Galactic-environment screening.

If the mouth pair is already connected before this clock-history cycle begins, the $0.80c$ history places its beginning 17,443.8 years before the present control event. A sighting 2,030.9651 years before control then occurs 15,412.8 years after that beginning. The **17,443.8 years are preparation history for the wormhole mouths, not A.R.G.O.'s onboard travel time**: the home mouth makes a 5,922.7-light-year out-and-back excursion before returning beside the observatory. The target mouth must already be at the historical site and the throat must remain traversable throughout; this construction cannot be assembled in the present and then opened retroactively for the 6 BCE placeholder. It also fails the photons-only premise during preparation because a mouth itself moves; treating this as the reference dark-matter endoscope would conflate two different architectures. A 10 km target-mouth-to-witness range plus the static 10 m Ellis light-transit benchmark adds 33.3898 microseconds to the required offset, negligible in this table but retained in the event equation above.

The conditional event ordering can be written without making the photon jump between dates. Let $T_f-T_i=17{,}443.7818$ years for the $0.80c$ profile, and let $L=2{,}030.9651$ years be the desired witness lookback. Choose $\Delta_{\rm clock}=L+\epsilon_{BA}+d/c$, with $\epsilon_{BA}=33.3564$ ns for the assumed 10 m static throat and $d/c=33.3564\,\mu$s for the assumed 10 km local light leg. In the anchor mouth's ideal inertial clock coordinate, the events are:

The 10 m throat number can be derived for the **static** Ellis reference metric used by the hull comparator. With radial motion ($d\Omega=0$),

$$
ds^2=-c^2dt_A^2+d\ell^2=0\quad\Longrightarrow\quad \Delta t_A=\frac{L}{c}=33.3564\ {\rm ns}.
$$

This is the anchor-mouth coordinate-time advance for that ideal radial photon path; its null proper interval is zero, so the photon has no rest-frame clock. The ultrastatic metric also conserves Killing frequency: with static mouth tetrads and no boost at the cut surfaces, the throat-only ratio is $\nu_{\rm exit}/\nu_{\rm entry}=1$. The calculator reports both results separately from the hull's prescribed timelike crossing (300 s proper time and 300 s of $A$-clock advance in the default example). Neither result supplies the finite transfer map of the accelerated-mouth spacetime: the static photon result is a local reference, while the mouth-clock history and exterior photon geodesic are still not joined to a single dynamic metric. Frequency shifts from moving mouths, their exterior gravitational fields, or a different time-dependent throat remain uncomputed.

| Event | Home-mouth clock $\tau_B$ | Anchor-mouth clock $\tau_A$ | Interpretation |
| --- | ---: | ---: | --- |
| Pairing event $C$ | $0$ | $0$ | The mouths are connected and synchronized before the clock-generating excursion. |
| Present control/entry $S_B$ | $T_f-\Delta_{\rm clock}$ | $T_f$ | The mouths have reunited; the home mouth is younger. |
| Target-side exit $P_A$ | — | $T_f-\Delta_{\rm clock}+\epsilon_{BA}$ | The photon advances continuously through the throat on its local future direction. |
| Witness reception $W$ | — | $T_f-L$ | The photon then follows an ordinary future-directed null leg of duration $d/c$. |

Thus $C\to S_B$ is the long clock-generating history, $S_B\to P_A$ is the assumed throat transfer, and $P_A\to W$ is ordinary local light propagation. The mouth map assigns $P_A$ an earlier exterior-date label than $S_B$, while the photon has a continuous future-directed tangent on the connected wormhole spacetime. If $W$ and $S_B$ lie on the same Earth worldline, the ordinary future timelike segment $W\to S_B$ closes a causal loop; the beacon solution must therefore satisfy a global chronology-consistency rule. This is an event ledger for the imposed equal-clock identification, **not** an integrated null geodesic in a solved dynamic metric. The actual throat must show that its finite transfer map joins the endpoint events and tangents; the table cannot replace that calculation. The target anchor is also idealized as inertial over the history, so the table does not yet place the mouth on Earth's real 6 BCE world-tube.

This closes a **kinematic clock-history** calculation and fixes the mouth-label sign. The target anchor is treated as inertial in this flat-exterior screen; following Earth's actual worldline over the full formation and mouth-motion history requires a separate ephemeris and gravitational model. It does not close the drive: the `c2` profile is prescribed, the dynamic wormhole metric and its conserved source are unsolved, and the target mouth's placement, persistent throat, photon transfer, and witness interception remain separate gates. The route is continuous in the prescribed exterior history; no claim is made that the spacetime can produce or support that history.

**Unit-slope two-way timing check.** The standard equal-clock construction can shift an event into the past without accelerating a movie. Use the same convention as above: home mouth $B$ is behind target mouth $A$ by $\Delta_{\rm clock}$ after reunion at exterior time $T_0$. Let $S_B$ be the control event at the home mouth, $P_A$ its target-side exit, and $Q_A$ a later target-side payload-collection event. Let $\epsilon_{BA}$ and $\epsilon_{AB}$ be the finite mouth-clock advances for the outbound $B\to A$ and return $A\to B$ crossings, respectively; let $\sigma$ be the target-mouth proper time from $P_A$ to $Q_A$. The maps have unit slope, so

$$
\begin{aligned}
\tau_A(P_A)&=\tau_B(S_B)+\epsilon_{BA},\\
\tau_A(Q_A)&=\tau_A(P_A)+\sigma,\\
\tau_B(R_B)&=\tau_A(Q_A)+\epsilon_{AB}.
\end{aligned}
$$

Once the home mouth continues at rest with $d\tau_B/dT=1$, its reunion offset cancels when we compare the return reading with the launch reading:

$$
T(R_B)-T(S_B)=\epsilon_{BA}+\sigma+\epsilon_{AB}>0.
$$

Thus this idealized outbound-and-return image path reaches A.R.G.O. *after* the control event; the large past offset sets the target epoch but does not make this return arrive before launch. For scale only, if each throat crossing takes 300 s and the probe spends 300 s on the target side collecting one sample, the receiver gets that sample 900 s (15 min) after control, before additional sensing, encoding, or decoding delays. A continuously sampled 5,000-year record would require about 5,000 years of target-side acquisition at unit slope and would arrive correspondingly later. A five-minute/5,000-year movie needs a separate derived time-compression transfer function, with its own bandwidth, frequency, energy, and noise accounting; the ordinary twin-clock offset does not provide it. This is an exact timing result only within the stated post-reunion, static-exterior, equal-clock toy model. The real mouths, finite throat maps, worldlines, and quantum payload transfer remain unsolved. The route calculator exposes the corresponding number in `unit_slope_return_payload_timing`: for a 5,000-year acquisition span and two assumed 33.356 ns crossings, the home receiver event is 157,788,000,000.0000000667128190 seconds after control. The explicit decimal preserves the assumed crossing terms; it does not imply that the throat or channel has been solved. The calculator also reports an uncompressed 1920×1080, 24-bit, 30-fps benchmark: a 5,000-year record is $2.36\times10^{20}$ bits, requiring about $7.85\times10^{17}$ bit/s to deliver in five minutes. Streaming at the native 1.493 Gbit/s would return the first sample after the two assumed crossings (66.7 ns) and the final frame after the full 5,000-year acquisition plus those crossings in this unit-slope toy model. Compression or a sparse perceptual/event code could reduce the payload, but needs a defined encoder and cannot alter the receiver event by itself.

#### The two-way event map separates magnification from reversal

Let $s$ be the home-mouth entry proper time. Define $F_{B\to A}(s)$ as a proposed target-mouth event-transfer map, excluding the local transit advance $\epsilon_{BA}>0$ accumulated during the finite outbound crossing. After target-side acquisition for proper-time interval $\sigma>0$, define $G_{A\to B}(q)$ as a proposed return map, excluding the local home-mouth transit advance $\epsilon_{AB}>0$. The general return delay is

$$
\Delta s_{\rm recv}=G_{A\to B}\!\left(F_{B\to A}(s)+\epsilon_{BA}+\sigma\right)+\epsilon_{AB}-s.
$$

As a kinematic requirement model only, take a locally affine outbound map $F_{B\to A}(s)=q_0+\kappa(s-s_0)$ and assume a reciprocal return map $G_{A\to B}=F_{B\to A}^{-1}$. Then

$$
\Delta s_{\rm recv}=\frac{\sigma+\epsilon_{BA}}{\kappa}+\epsilon_{AB}.
$$

A positive $\kappa$ returns the sample after launch. At $\kappa=1$, the result is the ordinary unit-slope delay $\epsilon_{BA}+\sigma+\epsilon_{AB}$. A large positive $\kappa$ compresses the target interval but leaves the return crossing delay. A negative $\kappa$ reverses the order of target events as $s$ advances, but the receiver is before launch only if $(\sigma+\epsilon_{BA})/|\kappa|>\epsilon_{AB}$; equality closes at launch, and a smaller compressed interval returns afterward. Any claimed pre-launch return must then intersect A.R.G.O.'s receiver worldtube and pass the global consistency test. At $\kappa=0$ the clock map is not invertible and this single-branch model fails; the full solution would need to resolve a caustic or multiple branches rather than use $F_{B\to A}^{-1}$.

This distinguishes two story requirements that need different maps. The often-quoted $5{,}000$-years-in-five-minutes factor, $|\kappa|\simeq5.26\times10^8$, specifies a magnitude only. The positive sign gives a compressed *forward* target sequence; a negative sign reverses target-event ordering. With $\sigma=5{,}000$ years and $|\kappa|=5.26\times10^8$, the compressed interval is about 300 s; whether the return is before launch then depends on the two finite crossing advances. A constant past offset changes the selected era but supplies neither that slope nor its sign.

**A non-unit $\kappa$ is not supplied by the standard wormhole clock offset.** The appendix's solved one-dimensional throat-mode benchmark gives a translated impulse response, $T_{\rm out}=T_{\rm in}-\Delta_{\rm clock}+\tau_{\rm th}$, with unit slope. In that benchmark, changing $\Delta_{\rm clock}$ moves the whole pulse train but leaves its duration and order unchanged. Therefore $\kappa\ne1$—especially $\kappa<0$—is a target transfer law, not an established mouth-identification rule. To promote it to a physical candidate, derive the time-dependent Green function from a specified Lorentzian metric, throat field equation, boundary conditions, and source; show each characteristic remains future-directed locally; and calculate the redshift, pulse distortion, energy transfer, and return map. For time-dependent or nonreciprocal mouths, do not assume $G_{A\to B}=F_{B\to A}^{-1}$: derive both maps from that same solution and evaluate $G_{A\to B}(F_{B\to A}(s)+\epsilon_{BA}+\sigma)+\epsilon_{AB}$ with the complete loop state. The affine map above sets requirements; it does not construct a throat that realizes either sign.

Ordinary light sets the comparison. A signal crossing 1,000 light-years in flat spacetime takes about 1,000 years for clocks at rest with the endpoints. A photon's proper time is zero, but that does **not** make the receiver's wait zero. Dividing an exterior distance by five cabin minutes to claim a local speed above $c$ is the wrong calculation: in the throat, the probe must remain timelike and its locally measured speed below $c$. The extraordinary part is the global event matching of the two mouths, not a locally superluminal dash.

To create the proposed sighting, the lens must emerge outside Earth at the right historical location and emit or reflect photons that reach an actual witness along a future-directed null path. The same tip must collect scene photons and transmit them to A.R.G.O.; this return route may require the time-shifted throat because the ancient event can lie outside the observatory's ordinary past light cone. Returning information, making repeated visits, and avoiding contradictions require a chronology-consistency rule as well as collision screening.

The published two-bubble plot follows a mathematical **test-traveler worldline**, so it is relevant to probe transit. The illustrative 6 BCE fit accumulates 21,976.6339 years of traveler proper time before reaching the selected event—about $2.31\times10^9$ five-minute intervals. A separate profile tuning in the [clock calibration sweep](./_static/two-bubble-clock-sweep.html) reaches that same target after 300 seconds in the prescribed 1+1 centerline equations, but requires $\alpha\approx1.49\times10^9$, a first-leg separation of about 2,257 light-years, and a bubble-speed parameter $V/c\approx3.35\times10^8$; the full mathematical loop then takes about 2,031 traveler-years. This 300-second figure is not a clock result for the plotted 3D candidate: its transverse path has no combined metric or independently integrated proper time. The return-center time reversal is the intended time-travel segment in the source construction, so the former monotone-time support case split does not apply. A finite folded-time scan now samples both return-time branches and finds over 26,434 km of minimum sampled clearance between the two 1 km supports; this is encouraging but not a continuous separation proof. The [support-screen report](./_static/data/two-bubble-tuned-folded-support-scan.json) records the finite grid and its limits. A separate [isolated native-patch audit](./_static/data/two-bubble-300s-local-geodesic-audit.json) verifies the centerline transition equations, positive-lapse bound under its stated profile assumption, and 300-second proper-time integral, but it does not verify the globally joined metric. The target is still Earth's center, and no known source creates the prescribed metric. Neither profile is a navigable endoscope solution; the baseline route also collides with Earth at departure, target, and closure. This appendix adds a separate time-shifted-throat pilot calculation to expose the trade: a short local passage is possible only after a very long, extreme mouth history in the chosen twin-clock model.

### What the proposed mechanisms would have to do

| Idea | Could change the signal path mathematically | Still missing |
|---|---|---|
| Warp geometry | Change the relation between local light cones and distant exterior coordinates, potentially allowing a null signal to connect distant events with a small endpoint-clock interval. | A realizable, controllable metric and a causal model that defines who can send and receive signals. Warp metrics of this kind face severe energy-condition and quantum-energy obstacles. |
| Traversable wormhole | Carry the hull through a short throat; a clock offset can make a later entrant emerge in the past. | A way to create, hold open, move, or safely use a macroscopic throat. The mouth history, finite hull transit, and target event must all match. |
| Extra dimensions | In some brane-world models, gravity can take a shorter path through a higher-dimensional bulk than light confined to our 4D brane. | A means for ordinary photons or other information to enter the bulk. The cited shortcut concerns gravitational signals; it does not establish a fast optical or communications channel for A.R.G.O. |
| Gödel rotating cosmology | An exact global rotating-dust solution with a cosmological term contains closed timelike curves without the negative null energy required by a conventional wormhole throat. | It is a spatially homogeneous cosmology, not a localized, controllable device or a model of our observed universe. Its CTCs do not by themselves provide A.R.G.O.'s required beacon-to-witness null geodesic. |
| Dark-sector photon guide (book's lead mechanism) | One four-dimensional Lorentzian metric determines outbound, scene-return, and witness-bound null geodesics. Dark-sector stress-energy contributes to that metric; in the proposed chronology-violating geometry, a future-directed null ray may connect events whose Earth-era date labels run in reverse order. | Ordinary lensing preserves causal order. The book has not derived a metric with this event relation or a conserved dark-sector source for it. A complete model must solve the global geometry, field equations, stability, ray transfer, bandwidth, and image/energy budget together. No material probe need cross the guide. |
| Ordinary dark-matter lensing | Dark matter's gravity can bend, magnify, or split light from sources already behind it. | Lensing changes photon direction and delay but does not send a signal to an earlier event. The near-Earth point-mass scale in §5.4 requires enormous mass and gives severe local gravity; no controllable dark-matter lens is known. |

#### Lead fictional mechanism: a dark-sector photon guide

In the book's mission model, dark matter's gravity is the starting point: an organized dark-sector mass-energy distribution contributes to the metric, and photons follow null geodesics of that metric. The dark-sector field configuration is the imagined endoscope and its evolution is the journey; the photons do not travel inside or get carried by the matter. The lead model assumes **one global metric** in which locally future-directed null rays connect the required events despite their reverse Earth-era date labels; it does not add a separate nonlocal signal law or an independent ray-steering rule. The historical sighting is modeled first as A.R.G.O.'s own beacon photons reaching earlier-dated witnesses; the scene-viewing channel separately requires actual photons from the scene to reach A.R.G.O. Dark matter does not create either bundle. No ordinary endoscope, detector, or crew has to cross the route. This is a target condition on a still-unsolved metric and source model, not a derived capability of ordinary gravitational lensing.

That distinction matters physically. **This gravity-only model gives dark matter no direct interaction with light.** Other hypothetical dark-matter candidates could have non-gravitational photon couplings; they are not part of the model described here. Standard gravitational lensing changes null-geodesic paths through a metric and can produce multiple images and time delays, but it does not carry information outside the metric's causal structure. Dark matter is not a reflective pipe or glass fiber: photons propagate through spacetime regions whose curvature is sourced in part by the modeled field; the field does not receive, store, or deliver them. In source-free geometric optics, a ray bundle's amplitude obeys

$$
\nabla_\mu\!\left(A^2 k^\mu\right)=0,
$$

where $k^\mu$ is the null wave vector and $A$ is the wave amplitude. For vacuum propagation, the invariant specific intensity $I_\nu/\nu^3$ is conserved along each ray. The amplitude equation expresses propagation through curved spacetime, not transport by dark matter. Focusing changes the ray bundle's cross-section; relative motion or a time-dependent metric can change the locally measured frequency. These effects can alter observed flux, but they are not absorption or re-emission by dark matter. Ordinary absorbing or scattering material along the path, and the detector at the endpoint, must be modeled separately. Photons respond to spacetime curvature generated by dark-sector stress-energy; no direct photon–dark-matter interaction is assumed. Transparency does not mean gravity has no effect, and lensing is not a material conduit. Self-interacting dark matter is a family of particle models with interactions beyond gravity; that fact alone supplies neither a controllable lensing structure nor a chronology-changing path. The existing lens calculator remains a useful control case, not the evolving endoscope model ([general-relativistic radiative transfer](https://doi.org/10.1051/0004-6361/201732149)).

For transfer bookkeeping, let $s$ be physical path length measured in the local rest frame of the intervening material. The local transfer equation is

$$
\frac{dI_\nu}{ds}=j_{\nu,\rm ord}-\alpha_{\nu,\rm ord}I_\nu,
\qquad
\tau_{\nu,\rm ord}=\int_{\rm ray}\alpha_{\nu,\rm ord}\,ds,
$$

before adding scattering redistribution or detector response. Here $j_{\nu,\rm ord}$ and $\alpha_{\nu,\rm ord}$ are the emission and extinction coefficients of ordinary intervening material in its local frame; extinction includes removal from the ray by absorption or scattering. In the adopted gravity-only model, $j_{\nu,\rm dm}=\alpha_{\nu,\rm dm}=0$: the dark sector contributes to the metric and hence the null path, focusing, and frequency shift, while the transfer coefficients describe actual local emission or removal of photons. A proposed non-gravitational dark-matter interaction would add explicit model-dependent terms and energy-momentum exchange to both the transfer and field equations; it cannot be represented by silently changing the lens equation. Along a time-dependent or strongly curved path, evaluate the local frequency and material frame at each point, and propagate the invariant intensity with the relativistic transfer equation rather than applying this local flat-space form globally. This separates gravitational redshift and magnification from absorption and scattering ([Bronzwaer et al., 2018](https://doi.org/10.1051/0004-6361/201732149)).

The proposed dark-matter endoscope has a compact mathematical contract. In a classical four-dimensional GR model, solve

$$
G_{\mu\nu}+\Lambda g_{\mu\nu}=\frac{8\pi G}{c^4}T^{\rm total}_{\mu\nu},\qquad
T^{\rm total}_{\mu\nu}=T^{\rm dm}_{\mu\nu}+T^{\rm med}_{\mu\nu}+T^{\rm ordinary}_{\mu\nu}+T^{\rm EM}_{\mu\nu}+T^{\rm other}_{\mu\nu},\qquad
\nabla_\mu T_{\rm total}^{\mu\nu}=0.
$$

Here $T^{\rm dm}$ is supplied either by the Vlasov distribution $f$ or by a specified dark field such as $\chi$; include both only if the model contains both physical components. $T^{\rm med}$ is any field that controls or couples to the dark sector. $T^{\rm ordinary}$ includes the A.R.G.O. structure, Earth, witnesses, and any material scene source, while $T^{\rm EM}$ includes the beacon, scene, and all propagated photons. Do not add a second $T^{\rm rad}$ or $T^{\rm scene}$ for energy already counted in those sectors. $T^{\rm other}$ covers any additional matter or fields actually present. The total conservation equation is required by the Einstein equations' Bianchi identity and serves as a consistency check; it does not prescribe how the field configuration is created or controlled. Interaction terms transfer energy-momentum between sectors rather than adding an unbalanced source; for example, $\nabla_\mu T_{\rm dm}^{\mu\nu}=Q^\nu$ must be paired with $\nabla_\mu T_{\rm med}^{\mu\nu}=-Q^\nu$.

For the electromagnetic source, choose the Maxwell convention and units consistently. In the common convention where the Lorentz-force density on charged matter is $F^\nu{}_{\lambda}J^\lambda$, the field and charged-matter balances are

$$
\nabla_\mu T_{\rm EM}^{\mu\nu}=-F^\nu{}_{\lambda}J^\lambda,
\qquad
\nabla_\mu T_{\rm charged}^{\mu\nu}=+F^\nu{}_{\lambda}J^\lambda.
$$

Thus A.R.G.O.'s beacon power and recoil, any target-side field-to-light conversion, and absorption of the arriving photons must appear as opposite energy-momentum changes in the corresponding source, actuator, or witness matter. If ordinary material absorbs or scatters radiation, its transfer four-force must likewise be included; geometric focusing or a change in photon frequency is not an unaccounted source of energy. These local exchange equations do not solve the global chronology loop, but they prevent the optical channel from creating light or momentum without a source.

For a field-based dark-sector candidate, its equation follows from a specified action $S_{\rm dark}[\chi,g]$ through $\delta S_{\rm dark}/\delta\chi=0$; varying that action with respect to $g^{\mu\nu}$ supplies its stress-energy. In geometric optics, photons then follow null geodesics of the same metric, $k^\nu\nabla_\nu k^\mu=0$ and $g_{\mu\nu}k^\mu k^\nu=0$. This is how the field's organized gravitational shape acts as an endoscope: it bends and focuses light without directly absorbing or detecting it. Photons are only “collected” when focused rays reach A.R.G.O.'s ordinary optical detector. The action must specify how the field is prepared, shaped, and evolves, and how the lensed light preserves enough spatial and spectral detail for A.R.G.O. to reconstruct a scene. In a useful visualization, a **2D** view shows the apparent sky and ray tracks, a **3D** view shows the dark-sector density and lens geometry, and a **4D** view animates the evolving stress-energy and null paths against event time. The 4D animation must be sampled from the solved field, not drawn as a traveling ship.

For a twist-free bundle of neighboring null rays with affine tangent $k^\mu$, the expansion $\vartheta$ of its cross-section obeys the Raychaudhuri equation

$$
\frac{d\vartheta}{d\lambda}=-\frac12\vartheta^2-\sigma_{\mu\nu}\sigma^{\mu\nu}-R_{\mu\nu}k^\mu k^\nu,
\qquad
R_{\mu\nu}k^\mu k^\nu=\frac{8\pi G}{c^4}T_{\mu\nu}k^\mu k^\nu.
$$

The second equality follows from Einstein's equation because $g_{\mu\nu}k^\mu k^\nu=0$. Collisionless positive-mass dark matter obeying the null energy condition contributes nonnegative Ricci focusing; Weyl curvature changes the shear and image shape. This does not prevent ordinary lensing or guarantee monotonic focusing at every point, but it does mean a transparent dark-matter distribution is not a freely specifiable optical fiber: the ray-bundle Jacobi map, caustics, image multiplicity, and finite-source wave optics must be calculated from the full metric. Any chronology-support sector that violates the null energy condition can change this focusing balance, so its stress cannot be omitted from the same calculation.

The dark-matter endoscope needs an explicit stress-energy evolution, such as a field equation $\mathcal E[\chi,g]=0$ for a dark-sector configuration $\chi$, coupled consistently to the metric and satisfying $\nabla_\mu T_{\rm total}^{\mu\nu}=0$. Its gravitational field must focus the selected photons, remain stable, and admit the chronology-changing global event map. An ordinary static gravitational lens does not do this. If the chosen geometry uses a conventional traversable wormhole, standard classical GR requires null-energy-condition violation somewhere; for some null vector $k^\mu$, supporting stress must satisfy $T_{\mu\nu}k^\mu k^\nu<0$. That condition is not required merely to bend light with an ordinary lens. The story must specify the organized dark-sector state, its preparation/control law, and the global causal structure; “dark matter” alone is not a source model.

#### Weak-field lens check: focusing cannot reverse event order

The ordinary endoscope limit can be tested without choosing a dark-matter particle model. In a static, weak gravitational field, write the metric in isotropic coordinates as

$$
ds^2=-\left(1+\frac{2\Phi}{c^2}\right)c^2dt^2
+\left(1-\frac{2\gamma\Phi}{c^2}\right)d\boldsymbol{x}^2,
\qquad |\Phi|/c^2\ll1,
$$

where $\Phi$ is the Newtonian potential and $\gamma$ is the spatial-curvature parameter ($\gamma=1$ in GR). Setting $ds^2=0$ gives the coordinate travel time along a ray:

$$
dt=\frac{d\ell}{c}\sqrt{\frac{1-2\gamma\Phi/c^2}{1+2\Phi/c^2}}.
$$

While the weak-field lapse remains positive, the square root is real and positive. For a future-directed ray in this static chart, $\Delta t$ is therefore the integral of a positive quantity along the route: the lens can bend the ray and add a Shapiro delay, but it cannot make its arrival event earlier than its emission event in $t$. This is a scoped no-go result for an ordinary static weak-field lens, not a theorem about every possible dynamical or chronology-violating spacetime. To reach an earlier Earth event, the proposal must leave this regime and provide an explicit future-directed photon path in a single global geometry; merely lacking a global time function is not enough. The weak-field metric and null-ray treatment follow standard gravitational-lensing formalism ([Schneider, Ehlers & Falco lecture notes](https://wwwmpa.mpa-garching.mpg.de/~komatsu/lectureseries/S_Hilbert_Gravitational_Lensing.pdf)).

The smooth Milky Way halo gives a useful scale check on the lead dark-matter idea. For an approximately flat Galactic rotation curve, $v_c^2\simeq r\,d\Phi/dr$, so the potential change across one radial e-fold is $|\Delta\Phi|\simeq v_c^2$. Using the book's approximate Solar-System Galactic speed $v_c\simeq230\,\mathrm{km\,s^{-1}}$ gives

$$
\frac{|\Delta\Phi|}{c^2}\simeq\left(\frac{v_c}{c}\right)^2\simeq5.9\times10^{-7},\qquad \frac{2|\Delta\Phi|}{c^2}\simeq1.2\times10^{-6}.
$$

That is a weak-field lensing scale. The smooth Galactic halo's metric corrections are of order $10^{-6}$ over this radial scale; in the static model, future-directed null paths remain ordered by $t$, so this halo cannot provide the past-linked event relation. This is a scale comparison, not a theorem excluding all global topology or compact strong-field configurations. A.R.G.O.'s mission therefore needs a qualitatively different chronology-changing geometry and a source that actually generates it; relabeling the existing Galactic halo as an endoscope does not supply either ([NASA's approximate Galactic-motion scale](https://starchild.gsfc.nasa.gov/docs/StarChild/questions/question18.html)).

**What “dark matter does not absorb light” permits—and what it does not.** The transparent-lens premise means a photon can pass through a dark-matter distribution without being captured or reradiated, while the distribution's stress-energy curves the metric. In geometric optics its wave vector still obeys $k^\nu\nabla_\nu k^\mu=0$ and $k^\mu k_\mu=0$. A distribution of mass is therefore not an optical fiber: it does not impose a preferred track, hold a photon in place, or choose which old scene is delivered. Those outcomes require a solved metric and endpoint boundary conditions. In the static weak-field example above, $dt/d\ell>0$ for every future-directed ray, and the integrated halo delay is at most about 1.70 years for the selected Sun-to-edge segment. This neither rules out every imagined dynamical spacetime nor supplies one; it rules out using the ordinary smooth Galactic halo as the missing time-routing mechanism. The book's “conduit” remains a name for a proposed, as-yet-unsourced spacetime geometry, not a demonstrated dark-matter property.

For scene return, three questions must not be collapsed into “the old photons get here.” For a sky image, $P$ is a crossing event in the historical observing region, not a local photon-emission event: a specified astronomical source event $E$ must emit the photons, and the same continuous future-directed null geodesic must pass through $P$ and meet A.R.G.O.'s receiver worldtube at $R$. (For a local scene, define the emitter or scattering interaction at $P$ instead.) First, does that complete ray intersect the receiver? Second, does its bundle carry enough flux and angular information to reconstruct the scene? Third, can a physical source produce the metric that creates the path without violating its own field equations and consistency conditions? A gravitational lens can answer none of these from the word *dark matter* alone. The 6 BCE calculation later in this appendix is only a kinematic stress-test of a fixed crossing/receiver event pair; its roughly 2,029-year coordinate excess is not an observed photon delay, a required mass, or proof that an ordinary lens can trap the light. A complete solve must also connect the crossing event back to the astronomical emission event and report the full continuous ray, rather than initialize a new photon at $P$.

(photon-deflection-along-a-smooth-halo-path-from-the-solar-radius)=
#### Photon deflection along a smooth-halo path from the Solar radius

To estimate the optical effect without pretending the Sun is outside the Milky Way, take a photon that starts at Galactocentric radius $R_0=8\,\mathrm{kpc}$ and travels outward to a chosen halo boundary $R_h=200\,\mathrm{kpc}$. Use a deliberately simple singular-isothermal-sphere potential, $\Phi(r)=v_c^2\ln(r/r_0)$, so $v_c=230\,\mathrm{km\,s^{-1}}$ is the flat circular speed. This idealization has $\rho(r)=v_c^2/(4\pi G r^2)$, a central singularity, and a sharp outer truncation. It assigns the full observed circular speed to the halo instead of separating out baryons. Holding that speed all the way to 200 kpc implies an enclosed mass of about $2.5\times10^{12}M_\odot$, so it is a deliberately massive comparison rather than a fitted Milky Way halo. The real Galaxy has a core/bulge and a declining outer rotation curve; the singular model is particularly generous for a near-center ray and must be replaced by the measured baryonic-plus-halo profile for a prediction.

In the weak-field limit, the change in propagation direction is $\hat\alpha=(2/c^2)\int\nabla_\perp\Phi\,dz$. Let $\psi$ be the launch angle from the Galactocentric outward radial direction, $b=R_0\sin\psi$ the impact parameter, $z_0=R_0\cos\psi$, and $z_h=\sqrt{R_h^2-b^2}$. Integrating the transverse gradient $\nabla_\perp\Phi=v_c^2b/(b^2+z^2)$ gives

$$
\hat\alpha(\psi)=2\left(\frac{v_c}{c}\right)^2\left[\tan^{-1}\!\left(\frac{z_h}{b}\right)-\tan^{-1}\!\left(\frac{z_0}{b}\right)\right].
$$

For a nearly center-crossing ray, the limiting bend is $2\pi(v_c/c)^2\simeq3.70\times10^{-6}\,\mathrm{rad}=0.763$ arcsec; an exactly center-crossing path is excluded by the model's singularity. This is an upper scale for the chosen idealized profile, not the Milky Way's exact astrometric prediction. For comparison, the previous 10 m ring-at-10 km example calls for a bend of about $103$ arcsec in the distant-source limit, roughly 135 times larger. The same one-pass rays accumulate only about $1.38$–$1.70$ years of weak-field Shapiro excess from the Solar radius to the halo edge, versus the $2{,}029.322$ years of excess required for the 6 BCE placeholder's scene-to-camera return. This near-thousand-fold gap is a scale comparison for one static halo crossing, not a proof about arbitrarily engineered paths or multiple loops. The halo can perturb precise stellar positions and add a small forward delay, but it neither makes that nearby ring nor connects the beacon to an earlier Earth event. The $230\,\mathrm{km\,s^{-1}}$ local circular speed and $R_0=8\,\mathrm{kpc}$ are consistent with Galactic dynamical fits such as [Pato, Iocco & Bertone (2015)](https://arxiv.org/abs/1504.06324); the halo profile, truncation, and ray geometry above are declared model choices.

<iframe src="./_static/milky-way-halo-ray.html" title="Interactive weak-field photon deflection through a truncated Milky Way isothermal halo" loading="lazy" width="100%" height="1060" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

#### Event-level chronology test for a historical sighting

Let $S$ be the present beacon-emission event on A.R.G.O.'s Earth-bound worldline and $W$ the earlier reception event on a historical witness's Earth worldline. In the ordinary Earth history, the witness event can send a future-directed timelike signal to the later A.R.G.O. event, so $W\ll S$. A past-sighting channel in general relativity must also provide a future-directed null path $S\leq W$ in the proposed spacetime. Joining those two paths closes a causal loop; because one leg is timelike, the smooth Lorentzian construction contains a closed timelike curve (CTC). Thus the lead mission is not just unusual lensing: it is a chronology-violating solution, and the field and radiation must satisfy a consistency rule around the loop. The date label $t_W<t_S$ alone proves nothing—coordinates can be relabeled. Verify the causal relations, time orientation, and loop closure in one metric. Conversely, a spacetime with no global time function is only a candidate setting: the actual $S\to W$ null path and $W\ll S$ return must still be demonstrated. This push-up argument is standard causal structure reasoning; the CTC initial-value and consistency problem is treated by Friedman, Morris, Novikov et al. ([*Physical Review D* 42, 1915](https://doi.org/10.1103/PhysRevD.42.1915)).

#### Classical closure condition for the dark-matter field and light

Cut the proposed loop at a cross-section $\Sigma$ that the loop traverses, and collect the returning classical data into a state $Z$. The contents depend on the source model. For a Vlasov dark-matter model, include the full distribution $f|_{\mathcal P_\Sigma}$ over positions and momenta on the mass shell, not only its density moment. For a field model, include $\chi$ and its conjugate normal data; include the mediator field and its conjugate data if it controls the dark sector. In either case, $Z$ also contains gravitational data across the cut (such as the induced metric and extrinsic curvature, subject to the Einstein constraints), the electromagnetic field and its conjugate data, and any ordinary matter modes that interact with the loop. Propagating the coupled field equations once around the loop defines a return map $\mathcal F$ only if that global propagation problem is well posed. A self-consistent history must obey

$$
\mathcal F[Z_*;J_A]=Z_*,\qquad
G_{\mu\nu}[g_*]+\Lambda g_{\mu\nu}=\frac{8\pi G}{c^4}T^{\rm total}_{\mu\nu}[g_*,\chi_*,F_*],\qquad
\nabla_\mu T_{\rm total}^{\mu\nu}=0,
$$

where $J_A$ is A.R.G.O.'s prescribed beacon/control source and $F_*$ is the electromagnetic field in the candidate history. The witness light curve and A.R.G.O.'s returned image must both be outputs of this same fixed-point solution; they cannot be chosen independently to match the story. Report the closure residual, all fixed-point branches found, constraint violations, and the perturbation spectrum under declared boundary conditions. A converged numerical iteration is not a physical selection or stability argument. Since a CTC spacetime has no global Cauchy surface, this equation is a nonlinear global boundary-value condition, not permission to evolve arbitrary data once through the loop. No $\mathcal F$ has yet been derived for the proposed dark-matter endoscope, so this requirement remains unsolved. This is a classical field-closure condition; optional quantum fixed-point rules in the whitepaper are separate hypotheses and do not supply it.

#### Separate the source, route, and signal

The mission has three physically distinct layers:

| Layer | Mathematical object | What it must do | What it cannot do by itself |
| --- | --- | --- | --- |
| **Source** | Dark-sector fields and stress-energy, derived from an action | Supply a continuous, conserved source that generates the spacetime geometry | A name such as “dark matter” does not specify a controllable distribution or a time machine. |
| **Route** | Metric $g_{\mu\nu}$, global topology, time orientation, and boundary conditions | Define which events can be connected and whether the target lies in the future causal set of the launch event | A large lensing angle or long Shapiro delay does not change causal order. |
| **Signal** | Electromagnetic field or geometric-optics null bundles | Carry the beacon to witnesses and scene information to A.R.G.O. with calculated transfer, frequency, flux, and image quality | Transparent dark matter does not emit, absorb, store, or transport photons. |

This division changes how we should read the word **conduit**. A normal dark-matter lens can focus and split light, but cannot provide the required past event connection. A photon-transmitting, time-shifted throat would provide a candidate route map; a dark-sector scalar–tensor theory might be investigated as its source. That combined model is a useful next comparator, but it is no longer “lensing alone,” and no cited beyond-Horndeski throat solution supplies the required moving-mouth history or A.R.G.O.-to-witness mission. In general relativity a metric that admits null rays through a region does not automatically exclude timelike matter paths there, so the book should say that A.R.G.O. sends photons through the candidate route and keeps the crew at home—not claim that the geometry is fundamentally passable only by light.

For a time-shifted two-mouth comparator, use the existing calculator convention: $A$ is the historical-side reference mouth, and $B$ is the moving, lagging mouth beside A.R.G.O. Let $\Delta_{\rm clock}=\tau_A-\tau_B>0$ be the accumulated mouth-clock lag. Let $\epsilon_{BA}$ be the photon travel-time contribution for the pastward $B\to A$ crossing, and $T_{A\to W}$ the locally integrated photon travel time from the historical-side exit to a witness. The first flat-exterior event match is then

$$
t_W=t_S-\Delta_{\rm clock}+\epsilon_{BA}+T_{A\to W},\qquad
\Delta_{\rm clock}=t_S-t_W+\epsilon_{BA}+T_{A\to W}.
$$

This equation selects a required mouth offset; it does not generate one. It uses the same flat-exterior sign convention as the existing sighting-route calculation. The time shift must come from a continuous mouth history and one self-consistent throat metric. Replace $T_{A\to W}$ with a null-geodesic solution in the actual exterior, and use the solved mouth map rather than an independently fitted $\Delta_{\rm clock}$. A separate scene photon must enter the historical-side route and reach the A.R.G.O. receiver through the same global solution. If $W\ll S$ along an ordinary Earth-bound timelike path, then $S\preceq W$ from the beacon channel closes a causal loop; the complete geometry and radiation state need a loop-consistency rule.

There is a further timing consequence for the promised live view. In the ideal static, unit-slope mouth-map limit, write the throat crossing advances as $\epsilon_{BA}$ and $\epsilon_{AB}$, both nonnegative. The beacon arrival at the witness is

$$
t_W=t_S-\Delta_{\rm clock}+\epsilon_{BA}+T_{A\to W}.
$$

A scene photon emitted at that same event must first travel back from the witness to the historical-side mouth. Let $T_{W\to A}$ be that locally integrated return-to-mouth light time. The photon then crosses the reverse mouth map and arrives at A.R.G.O. at

$$
t_R=t_W+T_{W\to A}+\Delta_{\rm clock}+\epsilon_{AB}
=t_S+\epsilon_{BA}+T_{A\to W}+T_{W\to A}+\epsilon_{AB}>t_S.
$$

The large past offset cancels: the scene image arrives after the beacon launch, not at the launch event. For a reciprocal flat path, $T_{W\to A}=T_{A\to W}$; a curved or moving geometry requires integrating that return leg separately. The existing calculator's `unit_slope_return_payload_timing` instead starts acquisition at the target-side mouth, so it correctly includes the two throat crossings and acquisition interval but has no witness-to-mouth leg. A.R.G.O. may wait for a delayed view, but a five-minute return of a multi-millennial scene needs an additional derived transfer law and complete energy, bandwidth, noise, and chronology accounting. This timing result applies to the stated unit-slope comparator; a different global field solution could have a different map, but it must calculate it rather than assume simultaneity.

(critical-source-test-what-dark-matter-must-mean-here)=
#### Critical source test: what “dark matter” must mean here

For standard collisionless dark matter, the most direct GR baseline is a phase-space distribution $f(x,p)$ on the future mass shell, not necessarily a coherent scalar field. With $p^\mu p_\mu=-m^2c^2$, its geodesic-flow equation and stress-energy are

$$
p^\alpha\frac{\partial f}{\partial x^\alpha}
-\Gamma^j_{\alpha\beta}p^\alpha p^\beta\frac{\partial f}{\partial p^j}=0,
\qquad
T^{\mu\nu}_{\rm dm}(x)=\int_{\mathcal P_x}f(x,p)\,p^\mu p^\nu\,dP_x,
$$

where $p^j$ are independent spatial momentum coordinates and $dP_x$ is the invariant mass-shell measure. For any null vector $k^\mu$,

$$
T^{\rm dm}_{\mu\nu}k^\mu k^\nu
=\int_{\mathcal P_x}f(x,p)\,(p_\mu k^\mu)^2\,dP_x\ge0
$$

when $f\ge0$. This makes the null-energy-condition result explicit for a collisionless particle ensemble: its distribution moves along gravitational geodesic flow and sources the metric, but the Vlasov model supplies no independent command that arranges the distribution into a steerable optical guide. Any nongravitational control or collision term would be extra physics with its own exchanged stress-energy. This is the standard Einstein–Vlasov matter model ([Rendall & Rein, “Static solutions of the spherically symmetric Vlasov-Einstein system”](https://arxiv.org/abs/gr-qc/9304028)).

The same positive-distribution assumption also gives the weak energy condition needed by the local formation test. For any timelike observer vector $v^\mu$,

$$
T^{\rm dm}_{\mu\nu}v^\mu v^\nu
=\int_{\mathcal P_x} f(x,p)\,(p_\mu v^\mu)^2\,dP_x\ge0.
$$

Thus collisionless positive-mass dark matter obeys both the WEC and NEC in this model. It cannot by itself supply the negative averaged contribution required by Hawking's compactly generated, locally formed chronology-horizon result. The theorem constrains the **total** stress-energy, so any mediator, actuator, electromagnetic field, or additional chronology-support sector must be included in the same contraction, horizon-generator average, and field solution.

The geodesic-flow Vlasov equation is only the gravity-only baseline. A.R.G.O.'s proposed control must instead derive the force, mediator propagation, and equal-and-opposite energy-momentum transfer from a specified interaction. The scalar-action candidate below does this local bookkeeping explicitly and gives a forced transport equation, but it still lacks a solved cloud, actuator hardware, and chronology-changing metric. Its disturbance front, formation time, energy cost, and backreaction must be evaluated before it can serve as a control law; prescribing a desired $Q^\nu(x)$ or lens profile is not a substitute. The candidate's canonical scalar has a metric light-cone front, so it cannot independently carry a command to an earlier witness event. Any different characteristic cone would be additional causal physics requiring its own field equations and consistency tests.

**Ambient dark-matter inventory near A.R.G.O.** Local Galactic analyses put the Solar-neighborhood dark-matter density around $0.3$–$0.6\,\mathrm{GeV}/c^2\,\mathrm{cm}^{-3}$, with analysis-dependent uncertainties ([de Salas & Widmark, 2021](https://arxiv.org/abs/2012.11477)). At a fiducial $0.4\,\mathrm{GeV}/c^2\,\mathrm{cm}^{-3}$, uniform smooth-halo density inside a sphere of radius $3.612\,\mathrm m$—the spherical proxy used for A.R.G.O.'s drawn 23.7 ft footprint—amounts to only about $1.4\times10^{-19}\,\mathrm{kg}$. This is an inventory scale, not a measurement inside Earth's material or a limit on a hypothetical overdensity. For comparison, the later ordinary point-lens screen's $1.03\times10^{27}\,\mathrm{kg}$ mass would equal the smooth-halo dark matter inside a sphere about $0.74$ light-years in radius, if that mean density were uniform and every particle could be gathered. This is only a scale for ordinary lensing at the selected geometry; it is neither the required mass nor a sufficient source for the chronology-changing spacetime. The inventory comparison does not show that collisionless dark matter can be captured or compressed: formation, phase-space evolution, stress-energy, stability, and effects on nearby orbits all need solutions. It shows why the ambient halo around the observatory is not itself a dense lensing body.

**Capture and compression screen for that point-lens benchmark.** The $0.74$-light-year inventory sphere is diffuse: if it contained $1.03\times10^{27}\,\mathrm{kg}$ uniformly, its Newtonian escape speed at the edge would be only $v_{\rm esc}=\sqrt{2GM/R}\simeq4.4\,\mathrm{m\,s^{-1}}$. For a deliberately stated incident-speed scenario of $v_\infty=200\,\mathrm{km\,s^{-1}}$, particles arrive about $4.5\times10^4$ times faster than this escape speed and are not captured by a static lens potential. A collisionless, time-independent gravitational field cannot bind such passing particles without another channel to remove their positive orbital energy. In the idealized spherical point-lens picture, the required mass must then be concentrated within an Einstein impact scale of about $175\,\mathrm m$ at the 10 km, $1^\circ$ preset—roughly $4\times10^{13}$ times smaller in radius than the inventory sphere. Gathering the full benchmark mass from that incident-speed distribution would require transferring at least $\tfrac12 Mv_\infty^2\simeq2.1\times10^{37}\,\mathrm J$ out of its relative kinetic motion, before formation losses and stability costs. This is a scenario screen, not a measured local speed or a universal bound: the chosen speed must be replaced by a specified halo phase-space distribution, and an extended or nonspherical lens changes the concentration requirement. It does identify the missing actuator job precisely: the scalar must mediate capture, energy transfer/storage or disposal, and controlled compression, with the equal-and-opposite stress-energy and the resulting particle trajectories calculated. Merely prescribing the final lens density skips the difficult part of the mission.

There is a second, distinct energy scale in that compression. If, only for a Newtonian estimate, the cloud begins and ends as uniform spheres of the same mass at radii $R_i=0.74$ light-years and $R_f=175$ m, the magnitude of the self-gravitational potential-energy change is

$$
\left|\Delta U\right|=\frac{3GM^2}{5}\left(\frac1{R_f}-\frac1{R_i}\right)\simeq2.4\times10^{41}\,\mathrm J.
$$

This is not automatically energy the actuator must supply: collapse releases binding energy, which a settled final configuration must retain, transfer to the scalar or other degrees of freedom, or radiate. The amount that must be carried away depends on both configurations' velocity distributions and virial states; ordinary collisionless dark matter has no assumed radiative cooling channel here. The estimate is also only for the spherical point-lens idealization, whose final radius is identified with the Einstein impact scale. It is a warning that the capture-energy figure alone does not close the formation ledger. A realizable profile must evolve through the compression, account for its kinetic and field energy at every stage, and end in a stable lens rather than a transient collapsing cloud.

The final cloud also needs a dynamical support model. In the gravity-only comparator, a uniform sphere supported by collisionless random motion must satisfy the virial condition $2K+U=0$, with $K=\tfrac32M\sigma_{1D}^2$ and $U=-3GM^2/(5R_f)$. This requires a one-dimensional velocity dispersion

$$
\sigma_{1D}=\sqrt{\frac{GM}{5R_f}}\simeq0.030c
$$

for this mass and radius. Its gravitational dynamical time is only $t_{\rm dyn}\sim\sqrt{R_f^3/(GM)}\simeq9\,\mu\mathrm{s}$. These are Newtonian uniform-sphere scales, not a stable Einstein–Vlasov solution: a virial ratio alone does not establish a positive distribution function, resistance to perturbations, or survival under the proposed scalar force and external tides. A long-range attractive scalar coupling would alter both $U$ and the required dispersion; that coupled virial problem has not been solved. This baseline shows that the required final lens is a compact, rapidly evolving object. Its phase-space distribution and support must be solved on microsecond dynamical timescales while the mission's field and optical geometry are tracked; a static mass slider cannot stand in for that history.

There is a simple conditional limit for the scalar correction. If its range is much larger than $R_f$, it is unscreened there, and all particles have the same coupling $\beta$, the two-body force law above gives $G_{\rm eff}=G(1+2\beta^2)$. In the uniform-sphere virial estimate this changes the support scales to

$$
\sigma_{1D}(\beta)=\sqrt{\frac{G(1+2\beta^2)M}{5R_f}},\qquad
t_{\rm dyn}(\beta)\sim\sqrt{\frac{R_f^3}{G(1+2\beta^2)M}}.
$$

For the illustrative $\beta=1$ value, these become about $0.052c$ and $5.1\,\mu\mathrm{s}$. This is not an observationally allowed parameter selection or a stable halo solution; it shows that the same coupling invoked to gather the cloud also changes its final velocity distribution and response time. Finite range, nonlinear screening, unequal particle charges, or a time-dependent scalar field invalidate this effective-$G$ shortcut and require solving the full scalar–Vlasov–Einstein system.

**A concrete control candidate: a scalar force coupled only to dark matter.** This gives the vague “controller” a minimal action to test; it is not a time machine. In units $c=\hbar=1$, signature $(-,+,+,+)$, and with reduced Planck mass $M_{\rm Pl}=(8\pi G)^{-1/2}$, consider

$$
S=\int d^4x\sqrt{-g}\left[\frac{M_{\rm Pl}^2}{2}(R-2\Lambda)-\frac12\nabla_\mu\phi\nabla^\mu\phi-V(\phi)\right]
+S_{\rm dm}[\psi_{\rm dm},\widetilde g_{\mu\nu}]
+S_{\rm EM}[A_\mu,g_{\mu\nu}]
+S_{\rm vis}[\Psi_{\rm vis},g_{\mu\nu}]
+S_{\rm act}[\Psi_A,g_{\mu\nu},\phi],
\qquad
\widetilde g_{\mu\nu}=C^2(\phi)g_{\mu\nu},
\qquad
\alpha(\phi)=\frac{d\ln C}{d\phi}.
$$

Here $\phi$ is a canonical mediator, $\psi_{\rm dm}$ denotes dark-matter degrees of freedom, $\Psi_{\rm vis}$ denotes ordinary matter outside the actuator, and $\Psi_A$ denotes A.R.G.O.'s actuator degrees of freedom. The selective coupling is an explicit model choice: dark matter feels $\widetilde g_{\mu\nu}$, while ordinary matter and photons couple to $g_{\mu\nu}$; only the actuator has the additional direct interaction with $\phi$. All stress tensors below are defined in the Einstein frame using $g_{\mu\nu}$. A minimal localized actuator term would be

$$
S_{\rm act}=S_{\rm act,0}[\Psi_A,g]-\int d^4x\sqrt{-g}\,g_AJ_A[\Psi_A]\phi,
$$

where $J_A$ is a dynamical scalar source density/operator for the actuator degrees of freedom, supported by their solution inside A.R.G.O.; it is not a four-current. In these natural units the canonical field has mass dimension $[\phi]=1$, so the interaction must satisfy $[g_AJ_A]=3$ for the Lagrangian density to have mass dimension four. $J_A$ must follow from the actuator's own field equations, not be prescribed as a spacetime control function. In the equations below, $T^{\mu\nu}_{\rm act}$ is defined by varying the **full** $S_{\rm act}$, including the interaction $-g_AJ_A\phi$; using only the bare $S_{\rm act,0}$ stress tensor would leave the interaction stress out of the conservation ledger. Variation gives

$$
\Box\phi-V_{,\phi}=-\alpha T_{\rm dm}+g_AJ_A,
\qquad
\nabla_\mu T_{\rm dm}^{\mu\nu}=\alpha T_{\rm dm}\nabla^\nu\phi,
\qquad
\nabla_\mu T_{\rm act}^{\mu\nu}=-g_AJ_A\nabla^\nu\phi,
\qquad
\nabla_\mu T_{\phi}^{\mu\nu}=(-\alpha T_{\rm dm}+g_AJ_A)\nabla^\nu\phi,
$$

so the dark-matter, actuator, and mediator exchange energy-momentum while their sum remains conserved. In the pressureless-particle limit the dark-matter four-velocity obeys

$$u^\mu\nabla_\mu u^\nu=-\alpha\left(g^{\nu\rho}+u^\nu u^\rho\right)\nabla_\rho\phi.
$$

For a collisionless ensemble of particles with Einstein-frame mass $m(\phi)=m_0C(\phi)$, the phase-space distribution is supported on $p_\mu p^\mu=-m_0^2C^2(\phi)$ and obeys the forced transport equation

$$
p^\mu\frac{\partial f}{\partial x^\mu}
-\left[\Gamma^i{}_{\alpha\beta}p^\alpha p^\beta
+m_0^2C^2(\phi)\alpha(\phi)\nabla^i\phi\right]
\frac{\partial f}{\partial p^i}=0.
$$

Here $p^i$ are independent spatial momentum coordinates on the scalar-dependent mass shell. The force term follows from $p^\mu\nabla_\mu p^\nu=-m^2\alpha\nabla^\nu\phi$ for this momentum convention. The stress-energy moment of this same $f$ supplies $T^{\mu\nu}_{\rm dm}$; its momentum exchange with $\phi$ must reproduce the divergence identity in the action equations above. The conformal factor must remain positive so that $\widetilde g_{\mu\nu}$ is nonsingular. This forced kinetic equation is the scalar-coupled model; the earlier geodesic Vlasov equation remains the uncoupled comparison. It assumes no particle creation or collision term, so particle number remains conserved along phase-space flow. This writes down the transport closure, but still does not provide initial data, a solved dark-matter cloud, or a physically viable actuator.

**The scalar-force strength is another free input, not a steering prediction.** Around a background value $\phi_0$, define the dimensionless dark-matter coupling $\beta=M_{\rm Pl}\alpha(\phi_0)$ and, for a stable quadratic potential, the local scalar range $\lambda_\phi=\mu_{\rm eff}^{-1}$ with $\mu_{\rm eff}^2>0$. In the linear, unscreened, static limit, exchange of this scalar between two dark-matter particles with the same coupling gives

$$
U_\phi(r)=-\frac{\beta^2m_1m_2}{4\pi M_{\rm Pl}^2}\frac{e^{-\mu_{\rm eff}r}}{r},\qquad
\frac{|F_\phi|}{|F_N|}=2\beta^2(1+\mu_{\rm eff}r)e^{-\mu_{\rm eff}r}.
$$

Here $F_N$ is their Newtonian gravitational force. For a range much larger than $r$, $\beta=0.1$ gives a scalar force about $2\%$ of gravity, while $\beta=1$ gives about twice gravity. A short range suppresses the force exponentially; nonlinear screening or a different $V(\phi)$ changes this estimate and must be solved rather than folded into an adjustable gain. This is only the dark-matter self-force benchmark: the actuator's independent source $g_AJ_A$ has no specified scalar charge, so the equation does not yet predict how strongly A.R.G.O. can push the cloud. The model must choose and justify $C(\phi)$, $V(\phi)$, the actuator charge, and their allowed parameter range before the forced Vlasov equation can produce a numerical density history. An arbitrarily large $\beta$ is not a free control setting; it changes halo dynamics and must face astrophysical and cosmological constraints.

The potential is essential to the chronology-source audit. For a unit timelike observer $u^\mu$, with spatial projector $h^{\mu\nu}=g^{\mu\nu}+u^\mu u^\nu$, this canonical scalar has

$$
T^{\phi}_{\mu\nu}u^\mu u^\nu
=\frac12(u^\mu\nabla_\mu\phi)^2
+\frac12h^{\mu\nu}\nabla_\mu\phi\nabla_\nu\phi+V(\phi),
\qquad
T^{\phi}_{\mu\nu}k^\mu k^\nu=(k^\mu\nabla_\mu\phi)^2\ge0
$$

for any null $k^\mu$. Thus $V\ge0$ is sufficient for this scalar's WEC, while a sufficiently negative $V$ can make its local energy density negative for some observer without violating the NEC. The action leaves $V$ unspecified, so the mediator's WEC status is **undetermined**; it cannot be credited as the WEC-violating part of a chronology source until $V$, $\phi$, and the full interacting stress tensor are solved on the candidate horizon. A negative potential would still not supply the NEC violation required by the conventional static wormhole throat, and its stability, asymptotic geometry, and observational constraints would need separate checks.

This is a candidate fifth force that could alter the dark-matter distribution; it does not couple photons directly to $\phi$ or make dark matter absorb light. The scalar equation gives A.R.G.O. an explicit source channel, but not a working actuator: $J_A$, its hardware realization, coupling strength, field energy, and backreaction still have to be derived. With a canonical kinetic term, disturbances from this actuator propagate within the metric light cone; A.R.G.O. cannot independently issue a control command to an earlier event. If a global chronology-violating solution routes the field back to its own source, the actuator, mediator, dark matter, radiation, and geometry must all satisfy the same loop-closure condition. The canonical scalar and nonnegative collisionless dark-matter sectors each obey the null energy condition. For the displayed minimal interaction, take $J_A$ to be a scalar field operator with no metric-derivative dependence. Its direct Hilbert stress is $T^{\rm int}_{\mu\nu}=-g_{\mu\nu}g_AJ_A\phi$, hence $T^{\rm int}_{\mu\nu}k^\mu k^\nu=0$ for null $k^\mu$. The coupling exchanges energy-momentum but contributes no negative null energy by itself. If the actuator is minimally completed by a canonical scalar $\chi$ with $\mathcal L_{A,0}=-\tfrac12(\nabla\chi)^2-U(\chi)$, then $T^{A,0}_{\mu\nu}k^\mu k^\nu=(k^\mu\nabla_\mu\chi)^2\ge0$ as well. Derivative or nonminimal actuator interactions could change the stress condition, but they require an explicit action, a stability analysis, and their own stress-tensor calculation. Thus the minimally completed canonical candidate supplies no negative null energy for a conventional traversable-wormhole throat. This is a constraint on that throat mechanism, not a general no-go for every chronology-changing geometry; any formation theorem or global chronology claim has its own assumptions. It therefore makes one part of the control premise explicit while leaving the chronology-changing metric, past event connection, loop consistency, actuator engineering, and cosmological/fifth-force constraints unsolved. Cosmological constraints on coupled dark energy depend on the model's coupling history and potential: for example, one early-coupled-quintessence analysis combines Planck CMB, Pantheon+ supernovae, BAO, and BBN data to constrain the coupling jointly with the redshift at which it switches off, finding a degeneracy between them. That is evidence that large couplings can leave observable structure-growth signatures, not a universal numerical bound on this local actuator; its $C(\phi)$, $V(\phi)$, normalization, and time dependence would need to be matched to a specific observational analysis ([Goh et al., 2024](https://doi.org/10.1103/PhysRevD.109.023530); [Pourtsidou, Skordis & Copeland, 2013](https://arxiv.org/abs/1307.0458)).

#### Range and force are separate actuator requirements

The action does not yet specify the mediator's effective mass, so it does not predict how far the actuator's static influence extends. Linearize about a stable ambient field value $\phi_0$ and let $m_{\rm eff}^2=V_{\rm eff}''(\phi_0)>0$, including any density-dependent contribution from the dark-matter coupling. In natural units $c=\hbar=1$, an unscreened, static point source with scalar charge $q_A=\int g_AJ_A\,d^3x$ gives the benchmark profile

$$
\delta\phi(r)=-\frac{q_A}{4\pi r}e^{-m_{\rm eff}r},\qquad
|\mathbf a_\phi(r)|\simeq\frac{|\alpha q_A|}{4\pi}e^{-m_{\rm eff}r}\left(\frac1{r^2}+\frac{m_{\rm eff}}r\right).
$$

This is the weak-field, unscreened, point-source limit; a finite actuator, dark-matter response, nonlinear potential, or screening mechanism requires solving the sourced field equation. To have an unscreened static range at least $D=5{,}000$ light-years, the Compton wavelength $\lambda_\phi=\hbar/(m_{\rm eff}c)$ must be at least $D$, which means $m_{\rm eff}c^2\lesssim4.2\times10^{-27}\,\mathrm{eV}$. This is a range condition, not evidence that the actuator's force at that distance is strong enough: the amplitude still depends on $\alpha q_A$, and the actuator must supply the associated field energy and momentum. Conversely, making the scalar heavy suppresses the static force exponentially beyond $\lambda_\phi$. The Compton range must not be confused with a signal speed: the canonical field's disturbance front remains inside the metric light cone, and its actual transfer function also depends on frequency, background, and boundary conditions. Fifth-force bounds and screening are model dependent; the chosen coupling and potential must be compared with laboratory, Solar-System, and cosmological constraints before this is treated as a candidate actuator ([Bertotti, Iess & Tortora, Cassini test](https://doi.org/10.1038/nature01997); [Burrage & Sakstein, screened modified gravity review](https://arxiv.org/abs/1709.09071)).

The linearized *dynamic* field makes the distinction quantitative. In a locally flat, homogeneous background, a propagating mode obeys

$$
\omega^2=c^2|\mathbf k|^2+\omega_C^2,
\qquad
\omega_C\equiv\frac{m_{\rm eff}c^2}{\hbar},
\qquad
v_g=\frac{d\omega}{d|\mathbf k|}=c\sqrt{1-\frac{\omega_C^2}{\omega^2}}<c.
$$

The retarded Klein–Gordon response has support only on and inside the future light cone; a massive field also has an interior-cone tail ([Yaremko](https://arxiv.org/abs/1207.5002)). For the $5{,}000$-light-year range benchmark, $\omega_C\lesssim6.4\times10^{-12}\,\mathrm{s^{-1}}$. A Fourier component with angular frequency $\omega=1/(300\,\mathrm{s})$ would have a group-speed deficit of only about $2\times10^{-18}$ in this limit, yet its wavefront still cannot arrive sooner than $D/c\approx5{,}000$ years. Components with $\omega<\omega_C$ are evanescent in the homogeneous static background. The tiny mass that permits a long static range therefore does not turn a five-minute control pulse into a fast command; curved geometry, an actual waveform, and the full retarded transfer function are needed for a mission prediction.

The front-speed conclusion follows from the equation's principal part, not from the source-strength estimate. For the canonical action above, the mediator obeys a hyperbolic equation with principal operator $\Box_g$; a wavefront $\Sigma(x)=\mathrm{constant}$ therefore satisfies

$$
g^{\mu\nu}\nabla_\mu\Sigma\nabla_\nu\Sigma=0.
$$

The mass, potential, coupling strength, and actuator source change the field's dispersion, amplitude, and interior-cone response, but do not change this characteristic cone. A larger $q_A$, $g_A$, or $\alpha$ can strengthen the disturbance after it arrives; it cannot make its leading edge outrun the metric light cone. This statement is specific to the stated canonical kinetic term on a fixed Lorentzian metric. Derivative couplings or a modified principal part would be new physics and would need their own hyperbolicity, stability, and causal-cone analysis. A chronology-violating metric could change which global events lie along the future cone, but it must be solved before it can be used to route either the actuator signal or the beacon.

**Causal timing floor for a command sent from home.** In the ordinary weak-field exterior used for this benchmark, a control disturbance launched at A.R.G.O. cannot affect dark matter a distance $D$ away sooner than $D/c$. If the source–cloud separation is approximately static in one nearly inertial frame and the local response time $T$ can be treated as a duration in that frame, the earliest completion is therefore

$$
t_{\rm control}\ge \frac{D}{c}+T.
$$

At $D=5{,}000$ light-years, the one-way front alone takes at least $5{,}000$ years, before the local rearrangement time. For the one-day response example, the combined lower bound is about $5{,}000.00274$ years in this approximation. The nominal 300-second, one-AU response has no valid combined bound: its assumed start-and-stop profile is superluminal, so the calculator reports that completion time as unavailable. A tiny $m_{\rm eff}$ makes the static profile long-ranged; it does not make the field's causal front superluminal. A five-minute actuator command therefore needs either a field configuration prepared earlier, a separately specified non-metric influence law, or the already-solved chronology-changing geometry itself to carry the command. The last option cannot be used to derive that geometry unless the global field-and-command loop is solved self-consistently; otherwise it assumes the time machine as its own actuator.

Combine this with the finite-time motion bound below for a scale estimate. Let $T$ be the dark-matter element's local proper response time *after the scalar force is present*; it is not A.R.G.O.'s cabin interval and does not include signal propagation. If an actuator at A.R.G.O. must move an element by distance $L$ at range $D\gg L$, and the scalar is effectively long-range there ($m_{\rm eff}D\ll1$), then the static point-source acceleration is approximately $|\alpha q_A|/(4\pi D^2)$. Meeting the idealized start-and-stop requirement $a\ge4L/T^2$ therefore requires

$$
|\alpha q_A|\gtrsim16\pi\,\frac{L D^2}{T^2}\qquad(c=\hbar=1).
$$

The actuator's source strength also stores energy in the mediator field. For an ideal static spherical source of radius $R_A$ in this linear theory, the exterior Yukawa profile carries

$$
E_{\phi,\,r>R_A}=2\pi\int_{R_A}^{\infty}r^2\left[(\partial_r\delta\phi)^2+m_{\rm eff}^2(\delta\phi)^2\right]dr
=\frac{q_A^2}{8\pi}e^{-2m_{\rm eff}R_A}\left(\frac1{R_A}+m_{\rm eff}\right).
$$

This is the canonical field energy outside the source only; it omits the actuator's internal energy, the field inside the source, dark-matter response, and energy lost during formation. In the long-range limit $m_{\rm eff}R_A\ll1$, combining it with the required point-source charge gives the conditional exterior-energy scale

$$
E_{\phi,\,r>R_A}\gtrsim\frac{32\pi L^2D^4}{\alpha^2R_AT^4}.
$$

The parameter-point example below takes $m_{\rm eff}D\ll1$ and $R_A\ll D$, hence $m_{\rm eff}R_A\ll1$; the corrected finite-range term does not change its quoted energy at displayed precision.

This $D^4$ scaling is not a universal bound on all scalar theories: it follows from this unscreened static point-source profile and the local start-and-stop acceleration estimate. It does show why a long-range actuator cannot be assessed from force range alone; source size, coupling, formation history, and available field energy must be solved together.

The estimate is self-consistent only while the solution stays in its assumed regime. At minimum, the source-surface field excursion must remain within the range where $V_{\rm eff}$ and $\alpha(\phi)$ are well approximated by their linearized values, and the field's gravitational compactness must be small, $2GE_{\phi,\,r>R_A}/R_A\ll1$ in natural units. If the charge demanded by the force estimate violates either check, the linear Yukawa profile cannot be extrapolated: solve the nonlinear scalar equation, actuator dynamics, dark-matter response, and Einstein equations together. Screening may reduce the force and change the required charge; it is not a free localization knob.

**A parameter-point stress test.** Use the kinematic scale $L=1$ AU, put the actuator source at $R_A=3.61$ m (a spherical-equivalent radius from the 23.7 ft concept diameter), take $D=5{,}000$ light-years with $m_{\rm eff}D\ll1$, and choose gravitational-strength conformal coupling $\alpha=M_{\rm Pl}^{-1}$, where $M_{\rm Pl}=2.435\times10^{27}$ eV. This is a generic long-range stress-test distance, **not** the spatial separation or actuator range for Bethlehem. The one-day local-response case is timelike: its start-and-stop triangular profile has peak speed $2L/T\approx0.01155c$. Even this slow case's linear point-source estimate requires $|q_A|\approx3.1\times10^{59}$, gives $|\delta\phi(R_A)|\approx1.3\times10^{51}$ eV (about $5.5\times10^{23}M_{\rm Pl}$), and stores about $3.3\times10^{91}$ J in the exterior scalar profile. For the explicit constant-coupling completion $C(\phi)=e^{\phi/M_{\rm Pl}}$, $|\delta\ln C|=|\alpha\delta\phi|\approx5.5\times10^{23}$ at the source surface. The weak-gravity diagnostic $2GE_{\phi}/(R_Ac^4)$ is about $1.5\times10^{47}$. These values invalidate the assumed linear, weak-backreaction Yukawa solution; they are not actuator predictions. The audit also evaluates a nominal 300 s response for comparison, but that case is **kinematically impossible**: one AU in 300 s requires a mean speed $L/T\approx1.66c$, and the start-and-stop triangular profile would require $3.33c$. Its formal charge ($2.6\times10^{64}$), field energy ($2.3\times10^{101}$ J), and $|\delta\ln C|$ ($4.6\times10^{28}$) are therefore not physical estimates and must not be used as a five-minute design point. A five-minute cabin interval is not a 300 s local dark-matter response time; connecting them requires the chronology-changing time map that this candidate has not derived. The example further assumes the static force is already present at the cloud and says nothing about sending a command there; an ordinary 5,000-light-year signal leg still takes at least 5,000 years. A different coupling, extended source, nonlinear potential, screening, or chronology-changing characteristic could alter the calculation, but each requires solving the coupled equations rather than selecting a slider value.

The separate [reference-event screen](./_static/data/argo-computed-worldline.json) prevents a frame-dependent spatial offset from being mistaken for a force range. It places the selected Earth-center test event at $\Delta t\approx-2030.9644$ years and $\Delta x\approx0.202422$ light-years in the departure-rest frame, with a past-timelike Minkowski interval. Thus an ordinary retarded scalar command cannot reach that event; only a solved chronology-changing global geometry could alter the causal relation. The 0.202 light-year coordinate is not a static scalar source-to-cloud distance.

The SI-to-natural-unit conversions and both response-time cases are reproducible in the [calculation script](../scripts/audit_scalar_actuator_estimate.py); its [machine-readable output](./_static/data/scalar-actuator-stress-audit.json) records input values, explicit kinematic and source-estimate status labels, charge and field-energy scales, the Compton-range scale, compactness, the canonical wavefront condition, and ordinary-exterior command-plus-response timing bounds where the assumed profile passes its kinematic screen. In five minutes, light travels about 89.94 million km (0.601 AU, or 234 mean Earth–Moon distances); a 5,000-light-year control leg still takes at least 5,000 years in the stated frame. This is an arithmetic audit of conditional formulas, not an independent field-equation solution or a universal limit on an as-yet-unsolved chronology-violating metric.

This exposes the distance penalty: at fixed local $L$ and $T$, the required scalar charge grows as $D^2$. It is only a necessary point-source amplitude estimate; it omits the scalar charge and mass of the rearranged dark matter, actuator backreaction, geometric spreading of an extended source, screening, and the need to shape forces in more than one direction. In the ordinary chronology-respecting exterior, the disturbance must first propagate to $D$ (at least $D/c$ for the canonical field front). A chronology-changing spacetime could alter the endpoint-date relation, but then the control disturbance itself needs a solved characteristic path and loop-consistency condition. The same long range also means the unscreened static field is not a compact “tube” confined to the desired lens. Localizing the force requires a calculated source arrangement, nonlinear screening, or another field profile, each with its own equations and energy cost. The mission must solve that profile rather than draw a narrow conduit by hand.

#### First finite-time control bound

Before solving the scalar field, impose a simple local-inertial kinematic lower bound. Suppose a dark-matter element of mass $M$ starts and ends at rest and must be moved a distance $L$ in available actuation time $T$, with $L/T\ll c$. With no gravity or internal binding, its peak proper acceleration must satisfy

$$
a_{\max}\geq\frac{4L}{T^2},
\qquad
v_{\max}\geq\frac{L}{T},
\qquad
K_{\max}\geq\frac{ML^2}{2T^2}.
$$

The universal speed and kinetic-energy bounds follow from $L\le v_{\max}T$; the acceleration bound follows because the element must accelerate and brake within $T$. The profile that minimizes peak acceleration is triangular bang-bang motion, with constant acceleration for the first half and equal deceleration for the second; for that specific profile $v_{\rm peak}=2L/T$ and $K_{\rm peak}=2ML^2/T^2$. In the nonrelativistic limit, the scalar-force equation must therefore supply $|\alpha\nabla_{\perp}\phi|\gtrsim4L/T^2$ in this frame (restore units by multiplying the left-hand side by $c^2$). On an ordinary chronology-respecting, approximately flat exterior leg, a disturbance emitted from A.R.G.O. takes at least $D/c$ to reach a cloud at distance $D$; this propagation time is additional to $T$ if $T$ starts when the field arrives. For $D=5{,}000$ light-years, that exterior signal leg takes at least 5,000 years. In five minutes, a signal traveling at $c$ covers about 89.94 million km (0.601 AU, or 234 mean Earth–Moon distances). This is still only the first 300 s of an ordinary signal leg whose one-way travel time is 5,000 years. It is not a lower bound on every path in the proposed chronology-violating spacetime: a causal loop could alter the relation between endpoint dates and A.R.G.O.'s clock, but then the actuator disturbance itself must be propagated as a characteristic of the solved field equations through the same global metric, with its endpoint, energy, and loop consistency calculated. The field could instead be assumed to pre-exist along the route, but then its formation history and self-consistent chronology-violating geometry must already be supplied; pre-positioning is not a solution for the past-linked beacon ray. For scale, the minimum-acceleration triangular profile moves a test element one astronomical unit and brings it to rest again in one day with $a_{\max}=80.16\,\mathrm{m\,s^{-2}}$ and $v_{\rm peak}=0.01155c$; spreading the same maneuver over one Julian year reduces these to $6.0087\times10^{-4}\,\mathrm{m\,s^{-2}}$ and $9.481\,\mathrm{km\,s^{-1}}$. These are kinematic bounds, not a dark-matter-cloud solution: they omit the mass that must be rearranged, its initial velocity distribution, gravity, binding, mediator-field energy, and the lens profile required by the optical calculation. A real estimate must choose a lens geometry first, infer its mass and spatial extent, then evolve the coupled Einstein–Vlasov–scalar–actuator system and account for the work and momentum exchange.

The pressureless-dust approximation makes the same source test especially transparent:

$$
T^{\rm dm}_{\mu\nu}=\rho_{\rm dm}u_\mu u_\nu,\qquad
T^{\rm dm}_{\mu\nu}k^\mu k^\nu=\rho_{\rm dm}(u_\mu k^\mu)^2\ge 0
$$

for any null vector $k^\mu$. A canonical scalar dark-matter field also has a nonnegative null contraction, $T_{\mu\nu}k^\mu k^\nu=(k^\mu\nabla_\mu\chi)^2\ge0$. These standard sources can gravitate and lens light, but do not provide the negative null energy required at the throat of a conventional traversable wormhole. This is a rejection of the usual wormhole support mechanism for these sources, not a theorem excluding every chronology-violating spacetime. More generally, an evolving lens can change photon direction and travel time without changing causal order; if A.R.G.O. is to receive information from an event genuinely earlier than launch, the model still needs a separately derived chronology-violating global geometry, not just a large lens.

The lead mission must select a global chronology-changing solution and say where its causal structure comes from. Possibilities include a solution sourced by ordinary matter and gravity (which could be global and cosmological rather than a compact device), a nonstandard stress-energy with its own stability and conservation analysis, or a pre-existing topology or boundary condition. These are distinct model choices, not interchangeable shortcuts. Gödel's exact rotating-dust cosmology shows why the ordinary-matter option cannot be dismissed from the null-energy condition alone; it does not offer a localized, controllable A.R.G.O. drive. Separately, the proposed dark-matter distribution needs a specified history: derive it from its initial data and field equations, or provide an actuator model with its energy-momentum transfer. For any choice, calculate the complete $T_{\mu\nu}$, test conservation, stability, energy conditions and observational bounds, and solve the null boundary-value problem that connects A.R.G.O. to the historical witness. Until those results exist, “dark matter conduit” names the science-fiction premise; it is not a known capability of dark matter. The point-lens calculator below tests ordinary optical lensing scales only, not this chronology requirement.

#### Working source split for a photon-only chronology benchmark

To make the next calculation well-posed, assign the two jobs to separate sectors instead of asking ordinary dark matter to do both. Let collisionless dark matter $f$ shape the ordinary gravitational lensing and focusing, with $T^{\rm dm}_{\mu\nu}k^\mu k^\nu\ge0$. Let a distinct chronology-support sector supply whatever global geometry or throat makes the past-linked event relation possible. For a local traversable-wormhole benchmark, its stress must violate the null energy condition somewhere, $T^{\rm chron}_{\mu\nu}k^\mu k^\nu<0$ for at least one null direction at the throat. A wrong-sign scalar is an exact toy source for the static Ellis throat studied later, but its unbounded Hamiltonian makes it unstable; it is a diagnostic source, not a proposed material.

The bookkeeping would be

$$
G_{\mu\nu}+\Lambda g_{\mu\nu}=\frac{8\pi G}{c^4}T^{\rm total}_{\mu\nu},\qquad
T^{\rm total}_{\mu\nu}\equiv T^{\rm dm}_{\mu\nu}+T^{\rm chron}_{\mu\nu}+T^{\rm ctrl}_{\mu\nu}+T^{\rm ordinary}_{\mu\nu}+T^{\rm EM}_{\mu\nu},\qquad
\nabla_\mu T_{\rm total}^{\mu\nu}=0.
$$

Here $T^{\rm total}_{\mu\nu}$ is partitioned by physical sector so each contribution is counted once; if one actuator serves both control and mouth-moving roles, its stress tensor must not be duplicated. The cosmological constant is written separately on the left and is not included again in $T^{\rm total}_{\mu\nu}$. $T^{\rm chron}_{\mu\nu}$ must include the throat source and whatever field or apparatus moves the mouths; mouth motion cannot be prescribed for free. $T^{\rm ctrl}_{\mu\nu}$ includes any mediator and actuator used to shape the dark-matter distribution, with its interaction transfers canceled in the total conservation law. A.R.G.O. stays beside the home mouth: only its beacon photons cross to the earlier-side mouth, then travel on an ordinary future-directed null ray to each witness. Scene photons need a separately solved return route. Dark matter can lens either bundle, but it does not form the throat, absorb the photons, or set the mouth clock offset. This split is a speculative source architecture for comparison with the dark-matter-only lead, not a solved or stable time machine. This equation is only stress-energy bookkeeping: Einstein's equations are nonlinear, so adding a separately computed dark-matter lens metric to a static Ellis metric and then imposing moving-mouth clock offsets does not produce a solution. Replacing the ghost source requires a new action and a fresh metric solution; the joint model must solve one metric with all sectors' stress-energy, interaction exchange, mouth histories, and boundary or junction conditions together, then integrate the beacon and return rays in that metric. Until then, the lens-plus-throat picture is not a combined drive.

The route has three separate event maps. If the beacon enters home mouth $B$ at $S_B$, the throat map gives its target-side exit event $P_A=\mathcal M_{B\to A}(S_B)$. From $P_A$, integrate a future-directed null ray and solve its intersection $W_i$ with each witness world-tube. For a view collected at target-side event $Q_A$, the return throat map gives the receiver event $R_B=\mathcal M_{A\to B}(Q_A)$. In a locally flat target neighborhood with a stationary source and witness at range $d_i$, the final leg reduces to $t(W_i)=t(P_A)+d_i/c$; a real sighting needs the curved-spacetime null solve instead. Both throat maps must come from the same metric, mouth worldlines, and identification. A chosen offset may estimate $P_A$, but does not establish the photon intersection $W_i$ or a usable return event $R_B$. In the standard unit-slope equal-clock comparator, the image-return event follows control by the positive crossing and collection times; it does not return a multi-millennial scene to A.R.G.O. in minutes.

**Keep the no-go result within its assumptions.** The topological-censorship theorem shows that in an asymptotically flat, globally hyperbolic spacetime obeying the null energy condition, causal paths from past to future null infinity cannot probe nontrivial topology. This rules out a visible traversable-wormhole shortcut while those assumptions hold; it is not a theorem that every conceivable closed-timelike-curve spacetime is impossible. A chronology-changing proposal must state which assumption it changes and solve the resulting global geometry and source equations. Violating an energy condition, by itself, is not enough to create a traversable route or a self-consistent time machine ([Friedman, Schleich, and Witt, “Topological Censorship”](https://arxiv.org/abs/gr-qc/9305017)).

**A CTC does not always require wormhole-like negative null energy.** Gödel's exact solution is a useful source-level counterexample. One dimensionless coordinate form is

$$
 ds^2=a^2\left[-(dt+e^x dz)^2+dx^2+dy^2+\frac12 e^{2x}dz^2\right].
$$

It solves Einstein's equations for homogeneous, pressureless rotating dust plus a negative cosmological constant; in geometric units $c=1$ and this normalization, $8\pi G\rho=a^{-2}$ and $\Lambda=-1/(2a^2)$. The dust has positive density and nonnegative null contraction, and the cosmological-constant term contributes zero to $T_{\mu\nu}k^\mu k^\nu$ for null $k^\mu$. The spacetime nevertheless has closed timelike curves ([Gödel, 1949](https://doi.org/10.1103/RevModPhys.21.447)). In the standard dimensionless cylindrical chart, the azimuthal metric component is $g_{\phi\phi}=a^2\sinh^2 r\,(1-\sinh^2 r)$. Thus a circle at fixed $t,r,y$ is timelike when $\sinh r>1$, giving $r>r_c=\operatorname{arsinh}(1)=\ln(1+\sqrt2)\approx0.881$. This is a dimensionless coordinate threshold in that cosmology, not a radius in meters or a movable bubble around A.R.G.O.

This does not give A.R.G.O. a local drive. The source is a whole-universe rotating-dust solution, not a compact lens that can be switched on near the observatory; it is globally chronology-violating rather than a time machine formed from ordinary initial data. Further, the dust worldlines themselves are not closed timelike geodesics, so the existence of accelerated CTCs does not mean collisionless dust particles spontaneously follow them ([Gleiser et al., 2005](https://arxiv.org/abs/gr-qc/0512037)). Nor does the metric supply A.R.G.O.'s particular future-directed null geodesics from beacon event $S$ to witness event $W$. Gödel's model prevents an overbroad NEC no-go, but does not establish a localized dark-matter endoscope.

**Scale check: the Gödel radius is set by a global rotating source, not density alone.** For the homogeneous dust solution, write its vorticity as an angular rate $\Omega$. The field equations give $\Omega^2=4\pi G\rho$ and require $\Lambda=-\Omega^2/c^2$; converting the exact dimensionless threshold above to SI gives

$$
r_c=\sqrt{2}\,\operatorname{arsinh}(1)\frac{c}{\Omega}.
$$

The reproducible arithmetic is in [`audit_godel_ctc_scale.py`](../scripts/audit_godel_ctc_scale.py) and its output in [`godel-ctc-scale.json`](_static/godel-ctc-scale.json). If one inserts an illustrative local-halo density $7.13\times10^{-22}\,\mathrm{kg\,m^{-3}}$ into the *homogeneous Gödel equations*, the scale is $r_c\approx15.7$ Mpc. Inserting the illustrative Plummer-core density used in the lens model, $3.23\times10^{21}\,\mathrm{kg\,m^{-3}}$, gives $r_c\approx227$ m. A 5 m threshold would require $\rho\approx6.66\times10^{24}\,\mathrm{kg\,m^{-3}}$ in that same homogeneous model. These are scale comparisons only: those halo densities are not Gödel sources, and the second is an inhomogeneous Plummer core. Neither has the solution's coherent rotation everywhere or its matched negative cosmological constant. So the result does not mean a dark-matter lens of either density contains a CTC; it quantifies why the exact Gödel counterexample cannot be localized by substituting a density into its radius formula.

**A concrete dark-field control model fails the wormhole-source test.** In signature $(-,+,+,+)$ and natural units $c=\hbar=1$ for the field action, take a minimally coupled canonical scalar as the simplest field candidate:

$$
S_\chi=-\int d^4x\,\sqrt{-g}\left[\frac12 g^{\mu\nu}\nabla_\mu\chi\nabla_\nu\chi+V(\chi)\right],\qquad
T_{\mu\nu}=\nabla_\mu\chi\nabla_\nu\chi-g_{\mu\nu}\left[\frac12(\nabla\chi)^2+V(\chi)\right].
$$

For every null vector $k^\mu$, the metric-proportional terms vanish on contraction, leaving

$$
T_{\mu\nu}k^\mu k^\nu=(k^\mu\nabla_\mu\chi)^2\ge0.
$$

This field can source curvature and gravitational lensing, but cannot supply the negative null energy required at a conventional static traversable-wormhole throat. Reversing the kinetic sign gives the Ellis-type phantom source a negative null contraction, but also the unbounded-below Hamiltonian already noted below; that is a mathematical comparator, not a stable dark-matter candidate. This calculation rejects one simple source model for the wormhole branch. It does **not** prove that every chronology-violating geometry is impossible, nor does it solve the lead model, which still needs its own global metric and source.

**A published dark-matter wormhole comparator uses modified gravity.** De S. Silva et al. construct static Morris–Thorne geometries in an effective loop-quantum-cosmology (LQC) model, using NFW, pseudo-isothermal, and perfect-fluid density profiles with $p=\omega\rho$. Their effective source is

$$
\rho_{\rm eff}=\rho\left(1-\frac{\rho}{\rho_c}\right),\qquad
p_{\rm eff}=p-\frac{\rho(2p+\rho)}{\rho_c},
\qquad
\rho_{\rm eff}+p_{\rm eff}=(\rho+p)\left(1-\frac{2\rho}{\rho_c}\right).
$$

Thus, for ordinary $\rho+p>0$, the effective NEC can become negative when $\rho>\rho_c/2$; the ingredient is the LQC correction to the field equations, not a new optical property of dark matter. The paper reports static throat geometries and checks geometric regularity for selected parameters, but this is not a dynamical formation or perturbative-stability result. As detailed below, the printed parameter sets for all three displayed Kretschmann-regularity examples appear to miss the necessary radial field equation at the throat; these examples need reconciliation before they can be treated as complete solutions. The model's equation of state and density parameters also need calibration against a physical dark-matter model; a realistic local halo cannot be assumed to reach the correction-dominated regime without that comparison. Most importantly, even a verified static traversable throat would be only a possible ingredient: the work supplies no mouth time shift, chronology-violating global solution, formation history, controlled route, or A.R.G.O. photon boundary path. It is therefore a source-theory lead requiring an equation-level audit, not a demonstrated temporal drive ([de S. Silva et al., *Eur. Phys. J. Plus* 140, 289 (2025)](https://doi.org/10.1140/epjp/s13360-025-06214-2); [full text](https://arxiv.org/abs/2411.12063)).

**Throat equation audit of the plotted examples.** The paper uses $8\pi G=c=1$ and writes the radial equation as $G^r{}_r=p_{\rm eff}$. For a regular Morris–Thorne throat, $b(r_0)=r_0$ and finite $\Phi'(r_0)$ imply

$$
G^r{}_r(r_0)=-\frac{1}{r_0^2},\qquad p_{\rm eff}(r_0)r_0^2=-1.
$$

The same check fails for each of the three profiles in the paper's displayed Kretschmann-regularity examples, using the parameters printed in Figures 4, 8, and 12. The independent angular equation also has a simple throat limit. For finite $\Phi'$ and $\Phi''$, Eq. (13) gives

$$
G^\theta{}_\theta(r_0)=\frac{1-b'(r_0)}{2r_0}\left(\Phi'(r_0)+\frac{1}{r_0}\right),\qquad b'(r_0)=r_0^2\rho_{\rm eff}(r_0).
$$

Isotropy requires this to equal the same $p_{\rm eff}(r_0)$ appearing in the radial equation. Evaluating $\Phi'(r_0)$ from the paper's respective redshift functions gives:

| Figure and profile | $p_{\rm eff}(r_0)r_0^2$ | Required radial value | $G^\theta{}_\theta(r_0)r_0^2$ | $\omega$ required by radial equation |
| --- | ---: | ---: | ---: | ---: |
| 4, NFW ($\rho_c=10^{-5},\rho_0=10^{-6}$) | $+6.52\times10^{-7}$ | $-1$ | $+0.7365$ | $-1.37\times10^6$ |
| 8, pseudo-isothermal ($\rho_c=5\times10^{-6},\rho_0=10^{-6}$) | $+4.16\times10^{-7}$ | $-1$ | $+0.5059$ | $-1.84\times10^6$ |
| 12, perfect-fluid profile ($\rho_c=5\times10^{-5},\rho_0=10^{-7}$) | $+7.62\times10^{-7}$ | $-1$ | $+1.2004$ | $-1.29\times10^6$ |

The $\omega$ values needed to force the radial throat condition are far from the cold-dark-matter-like $\omega\approx0$ regime and change the source being modeled. The angular pressure is also unequal to $p_{\rm eff}$ in every displayed case, contradicting the assumed isotropic source at the throat. These dimensionless mismatches are not removed by a unit conversion. A finite redshift function and a regular Kretschmann scalar do not establish that the independent Einstein equations hold. The PDF's NFW shape function includes a logarithmic term (lost in some HTML text extraction); with that term restored, its derivative does reproduce $b'=r^2\rho_{\rm eff}$, so the NFW issue identified here is specifically the pressure equations, not that derivative. Reproduce the radial and angular checks with [`audit_lqc_throat_examples.py`](../scripts/audit_lqc_throat_examples.py), selecting `nfw`, `pseudo-isothermal`, or `perfect-fluid`. This identifies necessary-equation mismatches in the displayed curvature examples, not a proof that every solution in the model fails; a corrected derivation, omitted normalization, or author clarification could change the assessment.

**Rescaling check.** A consistent change of length unit is $r_0,R_s\mapsto\lambda(r_0,R_s)$ with $\rho_0,\rho_c\mapsto\lambda^{-2}(\rho_0,\rho_c)$, so the field equations retain their form. Under it, $p_{\rm eff}$ and each Einstein-tensor component scale as $\lambda^{-2}$, while the diagnostic products $r_0^2p_{\rm eff}$ and $r_0^2G^\mu{}_\nu$ remain unchanged. For the NFW example, explicitly scaling the plotted lengths by $10$ and both density parameters by $10^{-2}$ leaves $r_0^2p_{\rm eff}=6.52\times10^{-7}$, $r_0^2G^r{}_r=-1$ at the throat, and $\omega_{\rm required}\simeq-1.37\times10^6$. Thus no consistent unit conversion repairs the mismatch. A different unstated conversion between the plotted parameters and the physical source would be a different model specification, not a unit rescaling; it must be supplied before the numerical figures can be physically interpreted.

**Regularity versus the throat NEC.** The issue extends beyond the displayed parameter choices for ordinary matter. Let $\eta=\rho(r_0)/\rho_c$. The effective source obeys

$$
\rho_{\rm eff}+p_{\rm eff}=(\rho+p)(1-2\eta).
$$

But a static traversable throat requires $b'(r_0)<1$. If both radial Einstein equations hold, then

$$
r_0^2(\rho_{\rm eff}+p_{\rm eff})=b'(r_0)-1<0.
$$

For the paper's three density profiles, its printed no-singularity bounds imply $\eta<1/2$: for NFW, substituting $\rho(r_0)=\rho_0R_s^3/[r_0(r_0+R_s)^2]$ into its bound gives this directly; for the pseudo-isothermal profile, $\rho(r_0)<\rho_0<\rho_c/2$; and for the $r^{-3}$ profile, its stated bound is exactly $\rho(r_0)<\rho_c/2$. Therefore, whenever $\rho+p=(1+\omega)\rho>0$ (in particular for cold dark matter with $\omega\approx0$), the model's regularity bound makes the effective NEC nonnegative at the throat, in direct conflict with the negative NEC required by flare-out. Under the paper's equations, profile assumptions, and regularity bounds, no regular static throat supported by this ordinary-matter branch can pass the necessary throat test. The plotted examples fail more directly in the independent pressure equations, as quantified above. The escape routes are substantive changes—allow $\omega<-1$, abandon the stated regularity condition, introduce anisotropic or additional sources, or modify the effective field equations—not a unit rescaling. Such changes would need a new complete solution and stability/causality analysis; they do not rescue the paper's displayed isotropic solutions as printed.

**Phantom branch throat-only check.** To verify that the NEC argument does not overreach, one can tune a phantom equation of state to satisfy both throat pressure equations while keeping $\eta<1/2$. For the NFW shape ratio $R_s/r_0=2$ and $\eta=0.4$, the radial throat equation fixes $\omega\simeq-4.8333$ and the density normalization $r_0^2\rho(r_0)\simeq0.7317$. This gives $b'(r_0)\simeq0.4390$, $r_0^2p_{\rm eff}(r_0)=-1$, and $r_0^2G^\theta{}_\theta(r_0)=-1$. This is only local throat matching, not a solution. Evaluating the same printed profiles at $2r_0$ yields $r_0^2(G^r{}_r-p_{\rm eff})\simeq+0.7712$ and $r_0^2(G^\theta{}_\theta-p_{\rm eff})\simeq+1.0923$. Thus even this deliberately tuned phantom example fails away from the throat; its negative-pressure fluid is also not a cold-dark-matter model. Reproduce it with the audit script by setting `--profile nfw --omega -4.833333333333333 --r0 1 --Rs 2 --rho-c 1.8292682926829268 --rho0 0.8231707317073171`.

An exploratory coarse scan then allowed $R_s/r_0$ from 0.1 to 10, $\eta$ from 0.01 to 0.48, and $\omega$ from about $-10^5$ to just below $-1$. It tuned each sampled throat to satisfy both pressure equations, then ranked points by the combined radial-plus-angular residual at $1.01r_0$, $1.1r_0$, $2r_0$, and $5r_0$. The best sampled NFW point has $R_s/r_0\simeq0.750$, $\eta=0.46$, $\omega\simeq-1.8022$, $r_0^2\rho(r_0)\simeq1.655$, and $b'(r_0)\simeq0.894$. Despite exact throat matching, its angular residual is about $+1.02$ at $1.01r_0$ and $+1.29$ at $1.1r_0$. The best sampled pseudo-isothermal and $r^{-3}$ profile points likewise have combined sampled residual norms about $1.69$ and $1.99$. The search brackets sign changes in $1/(\omega+1)$ on a finite grid, so it can miss tangent roots and is not a proof that no phantom solution exists. It shows why fitting the throat is insufficient: the same sourced metric must satisfy both pressure equations continuously. Reproduce the search with [`scan_lqc_phantom_throats.py`](../scripts/scan_lqc_phantom_throats.py); its output records the number of roots bracketed and the sampled range for each profile.

The issue is not confined to a limiting boundary value. Using $b(r_0)=r_0$, integrating the paper's $b'=r^2\rho_{\rm eff}$, and evaluating its printed redshift functions at $r=2r_0$ gives dimensionless residual pairs $r_0^2(G^r{}_r-p_{\rm eff},G^\theta{}_\theta-p_{\rm eff})$ of approximately $(+0.0987,+0.2742)$ for NFW, $(-0.0625,+0.1562)$ for pseudo-isothermal, and $(+0.2470,+0.4368)$ for the perfect-fluid profile. These use $r_0=1$ as in the figures; the finite-difference derivative used for $\Phi''$ is a numerical evaluation, not an independent symbolic proof. The script also samples $1.01r_0$, $1.1r_0$, and $5r_0$ to expose behavior across the exterior branch. The Bianchi identity does not make the individual radial and angular equations optional: conservation is necessary for a solution but does not replace checking every independent component. So the paper's statement that the density equation plus conservation suffice appears inadequate for the displayed isotropic stress tensor unless a further identity or normalization has been omitted.

**Density-scale check.** In standard improved-dynamics LQC for a spatially flat homogeneous cosmology, $\rho_c\simeq0.41\rho_{\rm Pl}$. If the static-wormhole model uses that same physical scale, its NEC-flip threshold is

$$
\frac{\rho_c}{2}\simeq0.205\rho_{\rm Pl}
\simeq9.5\times10^{112}\,\mathrm{J\,m^{-3}}.
$$

Local Milky Way estimates of roughly $0.3$–$0.6\,\mathrm{GeV\,cm^{-3}}$ correspond to $4.8\times10^{-5}$–$9.6\times10^{-5}\,\mathrm{J\,m^{-3}}$, about $10^{117}$ times below that threshold. At ordinary halo density the correction factor $2\rho/\rho_c$ is therefore negligible under this standard choice; the LQC density correction cannot turn the local smooth halo into the proposed throat source. This is a scale comparison, not an exclusion of every dark-matter clump or alternative quantum-gravity model. Lowering $\rho_c$ enough to activate the correction near a halo would be a different phenomenological parameter choice, which needs an explicit theory and independent observational constraints; it cannot be silently identified with the standard LQC critical density. Moreover, the standard value comes from homogeneous cosmological effective dynamics, so its use in a static inhomogeneous wormhole also needs a derivation rather than an assumption ([Ashtekar, Corichi & Singh](https://doi.org/10.1103/PhysRevD.77.024046); local-density review: [Read, *J. Phys. G* 48, 084001 (2021)](https://doi.org/10.1088/1361-6633/ac24e7)).

**A more concrete, but still incomplete, branch: beyond-Horndeski gravity.** Published static, spherically symmetric scalar–tensor wormhole solutions show that extending gravity beyond the Horndeski class can evade the standard Horndeski wormhole no-go result. A 2023 analysis found an example satisfying its high-frequency ghost and radial/angular gradient-stability conditions, while explicitly leaving low-frequency (“slow”) tachyonic stability unresolved ([Mironov & Volkova, *Phys. Rev. D* 107, 104061](https://doi.org/10.1103/PhysRevD.107.104061)). This makes beyond-Horndeski scalar–tensor theory a concrete comparator for a future source search, not a solved A.R.G.O. drive. It modifies the gravitational field equations rather than identifying an observed cold-dark-matter component; a scalar could only be called the proposed dark sector after its cosmology and structure formation also fit observation. Its static throat solution does not give the required formation history, time-shifted global geometry, beacon-to-witness null path, loop consistency, or a fit to dark-matter observations. The exact Lagrangian and parameter point must also satisfy multimessenger gravitational-wave speed limits, local-gravity and screening tests, and binary-system constraints; constraints on the broad theory class are strong but model-dependent ([Dima & Vernizzi](https://doi.org/10.1103/PhysRevD.97.101302); [Tattersall et al.](https://doi.org/10.1103/PhysRevD.97.084005)). Later work has fitted parameters of a specific beyond-Horndeski wormhole metric to X-ray-binary quasiperiodic oscillation data, but such model-dependent fits do not establish that the observed compact objects are wormholes ([Abdulkhamidov et al.](https://doi.org/10.1103/PhysRevD.109.104074)). In such a theory, the source must be judged from the full action and field equations; one cannot import the ordinary-GR matter NEC test unchanged and call the result a dark-matter stress tensor.

#### Source-and-causality decision gate

| Candidate | What it can establish | What it fails to establish | Current status |
| --- | --- | --- | --- |
| Collisionless cold dark matter (Einstein–Vlasov; dust limit) | A nonnegative phase-space distribution and stress-energy that evolve by geodesic flow and can curve spacetime and gravitationally lens photons. | A controllable compact lens, a chronology-changing global metric, or the negative null energy needed by a conventional traversable wormhole. | Optical baseline only; no time-drive solution. |
| Dark-matter profiles in effective loop quantum cosmology | The effective source algebra can violate the NEC above $\rho/\rho_c=1/2$. | The paper's regularity bounds keep all three isotropic profiles below that threshold at the throat, so ordinary matter ($\rho+p>0$) cannot provide the NEC violation required by flare-out. The plotted Figure 4, 8, and 12 examples also miss the independent pressure equations as printed. A phantom tuning can satisfy both throat pressure values but fails the equations away from the throat in the sampled example. | Fails for the stated regular ordinary-matter branch and for the tested throat-tuned phantom example. Other source sectors or modified equations require a new full solution; this is not a universal exclusion of LQC wormholes. |
| Helical Misner quotient | A locally flat metric with a global identification that creates closed null orbits at a chronology horizon and CTCs beyond it, without local curvature or stress-energy. | A mechanism that forms the identification from regular chronology-respecting initial data; a calibrated Earth embedding; or a sourced dark-matter endoscope. | Geometry-only control case: chronology is imposed topologically, not generated by the proposed field. |
| Published two-bubble test-traveler construction | A continuous future-directed timelike traveler path that closes in a prescribed two-bubble spacetime. | A self-sourced metric, the formation and control of the bubble pair, a finite saucer hull, or A.R.G.O.'s beacon-to-witness null boundary path. | Conditional geometric existence result; not a source or vehicle solution. |
| Gödel rotating-dust cosmology | An exact, globally chronology-violating GR solution with positive-density rotating dust and a negative cosmological constant; shows that the NEC alone is not a universal CTC prohibition. | A localized source or formation mechanism; closed dust geodesics; an Earth-compatible exterior; or A.R.G.O.'s beacon and scene-light boundary paths. | Exact cosmological counterexample; rejected as an A.R.G.O. endoscope design. |
| Local formation from regular, noncompact chronology-respecting initial data | A conditional source gate: if formation produces a compactly generated future Cauchy horizon, Hawking's analysis requires the averaged weak energy condition to fail on that horizon. | The present book has no candidate horizon or total stress-energy solution; ordinary collisionless dark matter alone obeys the pointwise WEC and NEC. | Not passed. Classify the horizon, solve the full source, and evaluate its horizon-generator energy before claiming formation. |
| Minimally coupled canonical scalar | An explicit dark-field equation and stress tensor; it can contribute to ordinary curvature and lensing. | Its null contraction is nonnegative, so it does not supply the standard wormhole throat source. Its existence as a field model does not imply a controllable configuration. | Useful control model; fails the conventional wormhole-source gate. |
| Ellis phantom scalar | An exact static two-ended throat with the required negative null contraction. | A bounded, stable source theory; moving-mouth dynamics; a chronology-changing A.R.G.O.-to-witness path; and a self-consistent optical loop. | Mathematical comparator with a ghost pathology, not a viable dark-matter design. |
| Beyond-Horndeski scalar–tensor gravity | Published static wormhole solutions and an example passing specified high-frequency linear perturbation stability tests. | Low-frequency stability remains unresolved; the exact parameter point is not shown here to pass gravitational-wave speed, local-gravity/screening, or binary-system constraints. It does not identify a dark-matter particle model or solve formation, chronology, mission optics, or cosmological dark-matter phenomenology. | Concrete theory comparator for future analysis; observational and stability gates remain open, so it is not a passing drive candidate. |
| Other noncanonical dark sector or pre-existing chronology-changing geometry | Could be investigated if its degrees of freedom, action, and boundary data are explicitly supplied. | Nothing is established until one coupled solution demonstrates the required causal links, stability or declared instability, conservation, optical transfer, and observational compatibility. | Unselected hypothesis; do not assign it a successful trajectory. |

The selection gate is conjunctive. A candidate advances only if the same solution supplies (1) a sourced metric and continuous field history, (2) a future-directed null path from A.R.G.O.'s beacon event $S$ to each witness event $W_i$ despite the earlier exterior date, (3) a separate valid scene-to-receiver path, (4) global consistency for any resulting closed causal curve, and (5) finite, computed flux and image observables. Failing any item rejects that candidate parameter set; it cannot be repaired by adding the point-lens result to an independently prescribed wormhole clock offset. The present book has no candidate that passes this gate.

**A historical field value is not a free initial condition.** In the Earth-bound reference mission, the proposed beacon path, together with the ordinary future route from the historical witness back to A.R.G.O., forms a closed causal curve. The complete spacetime is therefore not globally hyperbolic and has no global Cauchy surface from which one can simply evolve an arbitrary dark-matter profile forward through every event. The field at the historical sighting must be part of a globally self-consistent solution: its stress-energy, the metric, A.R.G.O.'s source pulse, witness-bound radiation, and any returned signal must all satisfy the coupled equations and loop boundary conditions together. A local profile sketched at the target does not explain how it got there, and prescribing it independently can violate conservation or make the loop inconsistent. The boundary-value problem may have no solution, one solution, or multiple solutions; the mission must report which, rather than selecting the profile that gives the desired apparition ([Friedman et al., “Cauchy problem in spacetimes with closed timelike curves”](https://doi.org/10.1103/PhysRevD.42.1915)).

#### Optional wormhole comparator: a coupled signal-path benchmark

The appendix already has two useful pieces, but they must not be added together as if they were one solution. The static Ellis–Bronnikov throat is an exact photon-accessible geometry sourced by a wrong-sign scalar; it has no mouth-clock offset and its static metric has a global time coordinate, so it does not send a beacon into the past. The moving-mouth calculator supplies a prescribed relativistic clock history and endpoint offset, but it does not solve the time-dependent throat, its source, or the junction stresses. Their outputs therefore do not yet define one metric containing the required null path $S\to W_i$.

One possible *comparison* is a **signal-only, time-shifted Ellis candidate**: keep A.R.G.O. and its crew outside; model the two finite mouth world-tubes and an Ellis-like throat; derive, rather than prescribe, the moving-mouth metric and junction stress-energy from a single action; integrate the A.R.G.O.-emitted beacon as a future-directed null geodesic through that solution; and test whether its witness endpoint is earlier on the declared Earth chronology while still satisfying $S\preceq W_i$. Then propagate perturbations and the complete loop state to test stability and self-consistency. Matter need not be sent through for this optical calculation, but the wormhole is still a photon-transmitting throat and its finite-size/tidal properties cannot be inferred from the point-ray result. **This does not model the lead dark-matter endoscope:** it assumes a wormhole topology and a phantom-field benchmark. The lead model still has no specified metric or dark-sector action; its first decisive computation is to show whether any chosen field solution produces the required global causal connection at all.

The local photon transit is not the 300-second hull benchmark. In the static zero-redshift Ellis metric, $ds^2=-c^2dt^2+d\ell^2+({\ell^2+r_0^2})d\Omega^2$, a radial null ray has $dt=d\ell/c$. For the existing 10 m throat segment from $\ell=-5$ m to $+5$ m, the static-coordinate transit is therefore

$$
\Delta t_\gamma=\frac{1}{c}\int_{-5\,\mathrm m}^{+5\,\mathrm m}d\ell=33.36\,\mathrm{ns}.
$$

That is a local transit through the static toy throat, not the pastward clock offset: it cannot make the ray reach an earlier Earth event. The 300 s value belongs to the assumed slow massive-hull benchmark. A dynamically shifted throat may change the endpoint map and accumulated delays, but the beacon's transit and frequency shift must be recalculated from that same dynamic metric.

For a photon-only timing screen, let $T_S$ be the home-mouth entry event, $T_W$ the desired witness-reception event in the same declared exterior chart, $\delta_\gamma$ the throat's coordinate transit, and $R/c$ the flat target-side flight to the witness. The required mouth offset is

$$
\Delta_{\rm clock}=T_S-T_W+\delta_\gamma+\frac{R}{c}.
$$

With the static 10 m Ellis segment above, $R=10$ km, and no post-exit delay, $\delta_\gamma+R/c=33.3898\,\mu\mathrm{s}$. Thus an illustrative 2,031-year witness lookback needs a mouth offset of about $2{,}031$ years plus $33.39\,\mu$s. Nearly the entire offset is not a photon transit time: it must come from the global mouth identification/history. This is only the boundary timing needed in the stated static-exterior approximation; it does not derive that offset, propagate a beacon through a dynamic throat, or establish a causal path in one metric.

This is a scoped candidate, not a claim that ordinary dark matter makes a wormhole. In the known Ellis toy source, the required negative null energy comes from the reversed-sign scalar and its Hamiltonian is unbounded below. The coupled test must either retain that pathology explicitly as a fiction postulate or replace it with a specified stable source theory that reproduces the required stress tensor. If the dynamic junction equations cannot be solved, or the beacon cannot satisfy the worldline boundary conditions, this candidate fails; do not repair it by independently tuning the clock offset or sliding the target date.

Integrate the outbound illumination, scene-return, and witness-bound signals as future-directed null geodesics, $g_{\mu\nu}k^\mu k^\nu=0$, within the chosen global solution. Derive their event maps, frequency shifts, magnifications, transfer functions, and image quality from the same metric and boundary conditions; do not assign dates with a calendar slider. A photon can be locally future-directed while its arrival has an earlier exterior-time label only if the global geometry permits that chronology. A material endoscope, if separately retained, requires its own timelike worldline and hazard analysis; it is not implied by these optical paths.

This lets the narrative be decisive within its chosen rules while leaving a falsifiable ledger: write the dark-sector action or modified field equations; compute how the organized dark matter evolves and its stress tensor; derive the global past-link and photon transfer map; establish stability and boundary conditions; and solve the coupled null boundary-value problems. Until those steps exist, the dark-matter endoscope is the book's chosen physics premise, not an observed dark-matter capability.

The interactive model should keep the outbound photon path, scene interaction, returned-image path, witness-bound path, and any global chronology map distinct. The optional endoscope worldline and full A.R.G.O. transit are separate comparison modes. Label the metric and source assumption; never draw a material probe on a photon path or call a clock-map offset a physical route.

## 1. Scope and claim discipline

The models answer a narrow question: **what continuous spacetime route could make a past-directed exterior arrival compatible with increasing traveler proper time, and what does the bubble-shaped craft premise actually constrain?** They do not provide a temporal propulsion law that can be built from known matter, a complete source-and-control theory for the published CTG geometry, or a safety case for a real mission.

This appendix studies the two-bubble rest-frame-transition construction of Shoshany and Snodgrass (2024), which gives a continuous timelike geodesic returning to its past in a prescribed spacetime, and a separate wormhole hull-transit candidate. The published geodesic is that of a test traveler in a metric containing two distinct, disjoint compact field supports; it is not a construction of a material vehicle. The Ellis throat is an exact geometry with a known phantom-field pathology, but its dynamically moving mouths, source, and ship-scale navigation remain unsolved. Neither construction is a completed A.R.G.O. drive.

Terminology in this note:

- $\tau$: traveler proper time, increasing along a massive traveler worldline.
- $T$: an exterior inertial time coordinate, available separately near the two mouths. In a chronology-violating spacetime there is no single global time function covering the full route.
- $A,B$: the two wormhole mouths, represented by finite world tubes rather than dimensionless points.
- $\Delta_{AB}$: the signed, operationally defined exterior clock offset between mouth events identified by traversal through the throat. Positive $\Delta_{AB}$ means arrival through the throat at $B$ has an earlier exterior $T$ than entry at $A$, after accounting for finite throat transit time.

For the two-bubble model, use $E(\tau)$ for the exterior epoch read in the initial asymptotic frame along the traveler's worldline. It is not globally a time function in a CTC spacetime and should not be confused with the traveler’s proper time $\tau$.

The route is a single continuous curve on the spacetime manifold. A coordinate chart that covers the exterior near $A$ need not cover the throat and exterior near $B$ with one globally meaningful time coordinate. A chart change or nontrivial topology is not a physical discontinuity; a teleportation operation that replaces the event or state without a connecting curve is. Astrarium must render the throat segment as an actual modeled path and retain its proper-time duration. A straight line or instantaneous endpoint swap between mouths is not an acceptable route representation.

Manifold continuity alone is not enough for Astrarium's no-jump requirement. The route must also expose a continuous traveler-epoch map $E(\tau)$ whose exterior endpoint values agree with the mouth matching map and the ephemeris events used for hazard queries. Any variation of $E$ through the throat must follow from a specified metric and atlas, not an arbitrary smooth interpolation. If a model cannot provide this continuous map, it fails the product requirement even if its abstract manifold curve is continuous.

## 2. Local throat geometry

In a static, spherically symmetric neighborhood of the throat, use proper radial distance $\ell$ and write the Morris–Thorne line element as

$$
ds^2=-e^{2\Phi(\ell)}c^2dt_w^2+d\ell^2+r^2(\ell)d\Omega^2,
\qquad d\Omega^2=d\theta^2+\sin^2\theta\,d\phi^2.
$$

Here $t_w$ is a local throat time coordinate, $r(\ell)$ is the areal radius, and $\Phi(\ell)$ is the redshift function. A traversable throat at $\ell=0$ has a minimum area radius $r_0=r(0)>0$, with

$$
r'(0)=0,\qquad r''(0)>0,
$$

and finite $\Phi$ so that no event horizon blocks passage. A physical model must also match this local geometry to two exterior regions, specify mouth world tubes and boundary/junction conditions, and solve for the stress-energy that sources the full geometry. The static metric alone does not encode the moving-mouth clock offset and is not a complete time-machine spacetime.

### Coordinate time inside a throat is not the drive

For a reduced continuity test, one may write a stationary radial chart ansatz

$$
ds^2=-c^2N^2(\ell)\left[dt-\frac{\alpha(\ell)}{c}d\ell\right]^2+d\ell^2+r^2(\ell)d\Omega^2,
$$

where $N(\ell)>0$ is a lapse and the dimensionless $\alpha(\ell)$ is a radial shift. For a radial traveler with $\dot\ell=d\ell/d\tau>0$, proper-time normalization and the local future branch give

$$
\frac{dt}{d\tau}=\frac{\alpha(\ell)}{c}\dot\ell+
\frac{1}{N(\ell)}\sqrt{1+\frac{\dot\ell^2}{c^2}}.
$$

Algebraically, this chart rate becomes negative when

$$
\frac{\alpha(\ell)}{c}\dot\ell<-
\frac{1}{N(\ell)}\sqrt{1+\frac{\dot\ell^2}{c^2}}.
$$

But this is only a **coordinate rate**, not a time-travel criterion. If $\alpha$ depends only on $\ell$, define

$$
t'=t-\frac{1}{c}\int_0^\ell\alpha(\xi)d\xi,
\qquad dt'=dt-\frac{\alpha(\ell)}{c}d\ell.
$$

The metric becomes $ds^2=-c^2N^2(\ell)dt'^2+d\ell^2+r^2(\ell)d\Omega^2$. The shift has been removed and no invariant earlier arrival follows from the negative $dt/d\tau$. It is mathematically the same coordinate pitfall as the flat-spacetime example below. This ansatz is a useful test that code can integrate smooth coordinates and match endpoints, but it cannot serve as the physical drive model, calculate an observable $\Delta_{AB}$, or demonstrate a wormhole time machine.

For an actual moving-mouth wormhole, the relative clock offset is a **global matching property** of the two mouth world tubes and the throat identification. It is not a local radial shift. The model must specify the full spacetime atlas, metric on both exteriors and the throat, mouth histories, and the identification map for events and tetrads across the throat. Only then can one compare entry and exit events using clocks synchronized by an explicitly stated exterior protocol and determine whether an exit is earlier in the relevant exterior time. The clock map must be derived from the complete geometry and mouth histories, not fit to a desired result. Before using any ansatz as physics, compute its Einstein tensor and source $T_{\mu\nu}$, check covariant conservation and energy conditions, and establish regular matching and stability.

Make this matching a numerical boundary condition rather than a prose promise. Let $\Sigma$ be a timelike mouth/worldtube boundary, $e^\mu{}_a$ its tangent basis, $n^\mu$ a consistently oriented spacelike unit normal ($n^\mu n_\mu=+1$ for the mostly-plus signature), and $h_{ab}=g_{\mu\nu}e^\mu{}_ae^\nu{}_b$ its induced metric. The two sides must induce the same geometry,

$$
h^+_{ab}=h^-_{ab}=h_{ab}.
$$

Define $K^\pm_{ab}=e^\mu{}_ae^\nu{}_b\nabla_\mu n_\nu$ and $[K_{ab}]=K^+_{ab}-K^-_{ab}$. If the boundary is smooth, require $[K_{ab}]=0$. If it carries a thin shell, its surface stress-energy is fixed by the jump, not an independent tuning knob:

$$
S_{ab}=-\frac{c^4}{8\pi G}\bigl([K_{ab}]-h_{ab}[K]\bigr),\qquad [K]=h^{ab}[K_{ab}].
$$

The shell's surface stress-energy must also satisfy the junction conservation equation $D_aS^a{}_b=-[T_{\mu\nu}n^\mu e^\nu{}_b]$, with the same normal and jump convention. These are the Darmois–Israel junction conditions ([Israel, 1966](https://doi.org/10.1007/BF02710419)). For A.R.G.O., evaluate them along the accelerated mouth histories and across the finite throat, then match the hull event and four-velocity through the identified mouth tetrads. If a thin shell is present, the ship is an extended body crossing a curvature jump: the crossing's tidal impulse and resulting material stress must be calculated, not inferred from the centerline trajectory ([Rubín de Celis & Simeone, 2021](https://doi.org/10.1140/epjc/s10052-021-09743-z)). Until these calculations supply either a smooth join or the required shell stress-energy and its dynamics, the static Ellis interior plus a special-relativistic mouth-clock profile are two adjacent models—not one dynamic wormhole spacetime.

#### Static finite-mouth matching: a calculable baseline

We can calculate the shell required by a simple static match. Cut the Ellis interior at areal radius $R>r_0$ on both sides, where the proper-radial cut is $\ell_m=\sqrt{R^2-r_0^2}$, and join each boundary to its own flat Minkowski exterior. The induced metric is continuous. With the normal on each side directed from the Ellis region into its exterior, the static temporal extrinsic curvature vanishes, while the angular terms are

$$
K^\theta{}_{\theta,\rm Ellis}=\frac{\ell_m}{R^2},\qquad
K^\theta{}_{\theta,\rm flat}=\frac{1}{R},\qquad
J\equiv[K^\theta{}_{\theta}]=\frac{1}{R}-\frac{\ell_m}{R^2}=\frac{r_0^2}{R^2(R+\ell_m)}>0.
$$

Israel's condition then fixes the surface energy density $\sigma$ and tangential pressure $p$ on **each** mouth shell:

$$
\sigma=-\frac{c^4}{4\pi G}J,\qquad
p=\frac{c^4}{8\pi G}J=-\frac{\sigma}{2},\qquad
\sigma+p=-\frac{c^4}{8\pi G}J<0.
$$

Thus this flat-exterior match requires negative surface energy and positive tangential pressure, and violates the shell's null-energy condition. The integrated shell energy is

$$
E_{\rm shell,one}=4\pi R^2\sigma=-\frac{c^4}{G}(R-\ell_m)=-\frac{c^4r_0^2}{G(R+\ell_m)},\qquad E_{\rm shell,two}=2E_{\rm shell,one}.
$$

For $r_0=5$ m, increasing $R$ reduces the magnitude of both surface density and integrated shell energy:

| Mouth areal radius $R$ | Cut coordinate $\ell_m$ | $\sigma$ per mouth | Shell energy per mouth |
| ---: | ---: | ---: | ---: |
| 5.5 m | 2.291 m | $-1.02\times10^{42}\,\mathrm{J\,m^{-2}}$ | $-3.88\times10^{44}\,\mathrm J$ |
| 10 m | 8.660 m | $-1.29\times10^{41}\,\mathrm{J\,m^{-2}}$ | $-1.62\times10^{44}\,\mathrm J$ |
| 20 m | 19.365 m | $-1.53\times10^{40}\,\mathrm{J\,m^{-2}}$ | $-7.69\times10^{43}\,\mathrm J$ |
| 50 m | 49.749 m | $-9.66\times10^{38}\,\mathrm{J\,m^{-2}}$ | $-3.03\times10^{43}\,\mathrm J$ |

The volume integral of the truncated Ellis phantom source on the static slice is $E_{\rm bulk}=-c^4r_0\arctan(\ell_m/r_0)/G$; the notebook calculator reports this separately from the two surface shells. Their sum is still only a static-slice source integral, **not ADM mass or a buildable energy budget**. This is a genuine matching calculation for a static, spherical interior and static flat exteriors. It does not describe the accelerated, translating mouths that generate the time offset. Nor does it supply a material action or equation of state for the shells, or the boundary source needed if the phantom scalar is truncated at each mouth. The dynamic Israel conditions, shell conservation and stability, and the hull's crossing of those junction layers remain open.

The coordinate-artifact issue can be demonstrated without a wormhole. In flat spacetime, start with inertial coordinates $T,x$ and define $t=T-\kappa x/c$. For an inertial traveler with $x=vT$,

$$
\frac{dt}{d\tau}=\gamma\left(1-\kappa\frac{v}{c}\right),\qquad
\gamma=\frac{1}{\sqrt{1-v^2/c^2}}.
$$

At $v=0.8c$ and $\kappa=2$, this gives $dt/d\tau=-1$, even though inertial time $T$, proper time $\tau$, and causal order all increase. The transformed metric has $g^{tt}=(\kappa^2-1)/c^2>0$, so the $t=\mathrm{constant}$ surfaces are timelike, not valid shared simultaneity slices. The transformation is globally a coordinate relabeling of Minkowski space and creates no time machine. Therefore Astrarium must define external epoch by calibrated exterior clocks and ephemeris event labels, not an arbitrary coordinate. A physical earlier arrival is a relation between those externally anchored events, supported by the full geometry and matching map; a negative coordinate derivative alone is insufficient.

For an idealized, radial, zero-angular-momentum traversal with no thrust, the local geodesic equations follow from the metric. More generally the vehicle four-velocity $u^\mu=dx^\mu/d\tau$ must satisfy

$$
g_{\mu\nu}u^\mu u^\nu=-c^2,\qquad\nu^\nu\nabla_\nu u^\mu=a^\mu,\qquad\nu_\mu a^\mu=0,
$$

where $a^\mu=0$ for free fall and nonzero $a^\mu$ represents a specified onboard force per unit mass. These equations preserve continuity and normalization, but do not supply the metric, mouth dynamics, or feasible vehicle control. Those must be inputs or solved as a coupled field-and-motion problem.

## 3. Producing an exterior time offset

The standard thought experiment begins with mouths synchronized while adjacent. One mouth is then transported on a relativistic journey and returned, or held at a different gravitational potential. Its accumulated proper time differs from the other mouth's. Morris, Thorne, and Yurtsever showed how, *if a traversable wormhole can be created and maintained*, a mouth clock offset can be used to form a time machine ([1988](https://doi.org/10.1103/PhysRevLett.61.1446)). In an approximately Minkowski exterior, the exact kinematic proper-time difference along a prescribed mouth path is

$$
\Delta\tau_{\rm kin}
=\int_{T_0}^{T_1}\left(1-\sqrt{1-\frac{v_B^2(T)}{c^2}}\right)dT,
$$

where $v_B(T)$ is the transported mouth's speed in the chosen inertial exterior frame. This is an exact special-relativistic expression for the kinematic proper-time difference in that inertial frame, not a weak-field approximation. In a weak, slowly varying gravitational field with potential $\varphi$, include the leading gravitational contribution by using

$$
d\tau\simeq dT\left(1+\frac{\varphi}{c^2}-\frac{v^2}{2c^2}\right).
$$

The clock difference is not yet the traversal map. The model must specify how the two mouth clock readings are identified through the interior, the proper-time and redshift accumulated in crossing, and the exterior coordinate transformations at each mouth. Define $\Delta_{AB}$ from that complete matching map; do not silently equate it to $\Delta\tau_{\rm kin}$ when acceleration, gravity, or throat dynamics matter.

For the idealized twin-paradox construction, take a short throat and small mouths, initially colocated and at rest in an approximately Minkowski exterior. Let $T$ be inertial time in the frame where mouth $A$ remains at rest, and let mouth $B$ follow a specified round-trip worldline. If their mouth clocks start synchronized and are identified by equal elapsed mouth proper time through the throat, then

$$
\tau_A(T)=T-T_0,\qquad
\tau_B(T)=\int_{T_0}^{T}\sqrt{1-\frac{v_B^2(T')}{c^2}}\,dT'.
$$

At a reunion event $T_1$, the clock lag is

$$
\Delta_{\rm clock}=\tau_A(T_1)-\tau_B(T_1)
=\int_{T_0}^{T_1}\left(1-\sqrt{1-\frac{v_B^2(T)}{c^2}}\right)dT>0.
$$

In this idealized model the wormhole identification connects mouth events with equal throat-clock readings. A $B\to A$ crossing at reunion can emerge at the earlier exterior event where $A$'s clock reads $\tau_B(T_1)$; the exterior date separation is $\Delta_{\rm clock}$, up to finite throat length, acceleration regions, gravity, and mouth-size corrections. In the notation above, where positive $\Delta_{AB}$ means an earlier $A\to B$ exit, this twin-paradox arrangement has $\Delta_{AB}=-\Delta_{\rm clock}$, while the reverse $B\to A$ traversal has the positive past offset $\Delta_{BA}=+\Delta_{\rm clock}$. This statement depends on the stated identification protocol and inertial frame; a different global identification can give a different map. It is not caused by an interior coordinate shift. The round-trip construction brings the mouths back near one another to make the clock lag and comparison transparent; a CTC requires an exterior return that reaches the entry event no later than the original entry, with a timelike path and state-consistent closure. A strictly earlier return leaves a margin and allows a finite wait along the entry-mouth world-tube. This is the canonical special-relativistic limit described by Morris, Thorne, and Yurtsever, not a complete solution for a finite, accelerated, self-gravitating wormhole.

The clock integral gives a useful lower bound before choosing a detailed acceleration profile. If the transported mouth's speed never exceeds $\beta_{\max}c$, then over a home-frame history of duration $T$,

$$
\Delta\tau_{\rm kin}\le T\left(1-\sqrt{1-\beta_{\max}^2}\right),\qquad
T\ge\frac{\Delta\tau_{\rm kin}}{1-\sqrt{1-\beta_{\max}^2}}.
$$

At the same speed cap, the greatest clock lag per unit path length is $[1-\sqrt{1-\beta_{\max}^2}]/(\beta_{\max}c)$, so

$$
L\ge\frac{\beta_{\max}c\,\Delta\tau_{\rm kin}}{1-\sqrt{1-\beta_{\max}^2}}.
$$

For a $5{,}000$-year lag and $\beta_{\max}=0.8$, these ideal bounds are $T\ge12{,}500$ home-frame years and $L\ge10{,}000$ light-years of total mouth travel. They are infima: spending the whole history at the speed cap and reversing direction instantaneously violates the continuous-acceleration and reunion conditions. Smooth acceleration, a finite turnaround, gravity, and any endpoint-state constraints increase the required duration or travel distance. If the transported mouth plus the infrastructure that must move with it has a definable inertial mass $M$, its kinetic energy at $0.8c$ is at least $(\gamma-1)Mc^2=\tfrac23Mc^2\approx5.99\times10^{16}(M/\mathrm{kg})$ joules. This is peak stored kinetic energy, not necessarily net energy consumed if ideal recovery were possible; it excludes propulsion losses, acceleration stresses, and the wormhole's own stress-energy. This bound concerns only generating the mouth-clock offset; it says nothing about forming the throat, moving its ancient anchor to Earth, or safely transiting the endoscope.

### A formation-time gate: the anchor mouth cannot exit before it exists

The equal-clock rule carries an important initial-condition constraint. Let $F$ be the event at which the two mouths first exist as a connected, traversable pair, and synchronize their throat-clock readings there to zero. Let $E$ be a later entry event at mouth $B$, and let $X$ be the corresponding exit event at mouth $A$. For an ideal equal-clock throat with finite crossing allowance $\delta_{\rm th}>0$,

$$
\tau_A(X)=\tau_B(E)+\delta_{\rm th}^{(A)},\qquad
\tau_A(F)=\tau_B(F)=0.
$$

Because $B$ follows a future-directed timelike worldline after formation, $\tau_B(E)>0$ for any genuine later entry. Therefore $X$ must lie on mouth $A$'s **post-formation** worldtube. In the same ideal synchronization convention, if $\Delta_{\rm clock}=\tau_A(E)-\tau_B(E)$, then

$$
\tau_A(X)=\tau_A(E)-\Delta_{\rm clock}+\delta_{\rm th}^{(A)}
=\tau_B(E)+\delta_{\rm th}^{(A)}>0.
$$

The exterior date at exit can be earlier than the entry date, but it cannot be earlier than the anchor mouth's formation event in its own chronology. A mouth pair formed in the present cannot use this standard clock-offset mechanism to emerge at a BCE event. For a historical sighting, the anchor mouth must already have existed and its propagated worldtube must pass through the target location at the target event. It need not have remained fixed on Earth during the entire history, but its route to that intercept must be solved and screened. “Create the throat now and choose an older exit date” violates the initial-value map; it is not a missing engineering detail. One can write down nonzero time-shifted mouth matching as initial data, but then the chronology-violating offset is assumed at formation rather than generated by the relativistic mouth trip; a global solution and consistency rule are still required.

This adds a large historical footprint to the mission. The target-side mouth, its supporting stress-energy, and any surrounding field must be part of the spacetime solution from $F$ through the sighting event. Their gravitational, optical, and environmental effects become predictions to compare with the historical record. A small visual aperture does not remove the throat source or its stress-energy. If the two-bubble metric is used instead, it avoids this particular mouth-pair construction but still needs a globally specified metric and source whose chronology-violating region exists along the complete traveler curve; it cannot inherit the wormhole's clock-offset formula.

**Five-thousand-year scale check.** For the calculator's smooth C2 profile, zero endpoint displacement, and peak mouth speed $0.8c$, requesting a 5,000-year mouth-clock offset takes an exterior mouth history of $42{,}944.56$ years. The moving mouth accumulates $37{,}944.56$ years of proper time, reaches about $7{,}290.50$ light-years from its starting point, and travels about $14{,}580.99$ light-years in total. The independent speed-cap bounds above are 12,500 years and 10,000 light-years, respectively; the C2 profile's higher values are the cost of this particular smooth, zero-displacement ansatz, not universal minima. In this idealized synchronized-pair setup, the anchor mouth's target exit occurs about $37{,}944.56$ years after the profile's starting event. If the control event is placed around 2026 solely for a calendar illustration, that prescribed history starts around 41,000 BCE, with the target exit near 3,000 BCE. Those are flat-chart arithmetic labels, not Earth-site reconstructions or a Star-of-Bethlehem date estimate. The pair must exist by the start and the target mouth must be propagated to intersect the Earth/site worldtube at the exit event. A crew aboard the moving mouth for the entire offset-generating excursion would experience nearly 38,000 years before the short final throat crossing; an uncrewed precursor avoids that crew-duration cost only by doing the long trip beforehand. This profile therefore cannot satisfy a five-minute crew journey by itself; it only demonstrates the clock-offset cost under the selected kinematic ansatz.

**Star-era formation gate.** As a separate scale check, request a witness event 2,031 Julian years before the control event (roughly a 6 BCE scenario label, not a date inferred from the Star narrative), a 10 km emitter-to-witness range, a 300 s throat crossing, and the C2 profile capped at $0.8c$. The calculated photon flight is $33.3564\,\mu$s, so the throat exit/emission is correspondingly earlier than witness reception. The required clock lag is $2{,}031.00000951$ years. Generating that lag from synchronized, zero-offset mouths requires a prescribed exterior history lasting $17{,}444.08$ years: the moving mouth accumulates $15{,}413.08$ proper years, reaches a maximum excursion of $2{,}961.40$ light-years, and covers $5{,}922.80$ light-years of path. At the same speed cap, the model-independent kinematic infima would be 5,077.5 exterior years and 4,062 light-years of total travel; the longer C2 result follows from its selected smooth profile. If the pair is assumed to form only at the present control event, the explicit formation gate rejects this candidate: the pair would need to exist at least $17{,}444.08$ years earlier. For the book's explicit control and target inputs (`2461331.636217` and `1719520.5` JD TDB), subtracting the computed C2 history gives a start at JD TDB `-3910019.4253`, or approximately 15,419 BCE in the proleptic Julian calendar (astronomical year $-15418$). This is only the calendar label of the assumed flat-history calculation; it does not identify the Star's date or establish an ancient Earth-site intercept. The standard equal-clock map also requires the anchor mouth to exist on a worldtube through the 6 BCE target event. A pre-shifted mouth identification could stipulate the offset at formation, but then it assumes the time-machine initial condition instead of generating it with this history. Reproduce the kinematic gate with `python scripts/estimate_hull_wormhole_transit.py --witness-lookback-years 2031 --emitter-range-km 10 --transit-seconds 300 --beta-max 0.8 --mouth-profile c2 --pair-formation-lookback-years 0`. The run reports `rejected_by_formation_time_gate_for_all_profiles`; it does **not** solve throat formation, move the ancient mouth to Bethlehem, calculate the throat stress-energy dynamically, or certify hull/site clearance. This makes the present-formed standard-wormhole route fail a specific requirement of the reference mission, rather than merely leaving its formation date unspecified.

The formation gate is only a necessary date-ordering check. Repeating the same run with `--pair-formation-lookback-years 17444.1` changes that one gate to “passes date-ordering screen only” (about 0.0184 years of margin), while the overall mission status remains `not_demonstrated`: no destination position or witness worldline was supplied, no Earth or other hazards were tested, and the moving-mouth kinematics are still not joined to the static throat metric. This comparison distinguishes a pair old enough on paper from a traversable, navigable stellar endoscope.

**BCE endpoint integration: geocenter boundary states now work; site navigation remains open.** The route planner accepts paired `--control-jd-tdb` and `--witness-jd-tdb` values and can now query DE441 Earth–Sun geocenter vectors at those exact TDB Julian dates through the [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html). This avoids converting a BCE date through Python `datetime` or POSIX time. In a reproducible 6 BCE placeholder run (`control JD 2461331.636217`, `witness JD 1719520.5`, 10 km emitter range, 300 s throat crossing, C2 profile), the target emission is JD TDB `1719520.499999999613930`. After transforming the DE441 endpoints into the target geocenter's instantaneous rest frame and applying the documented local Galactic velocity/acceleration approximation, the endpoint separation is **0.204297085 light-years**. The prescribed planar mouth profile matches that position and the transformed control velocity with zero reported endpoint residual; these boundary conditions are imposed by construction, not an independent physical validation.

This remains a **geocenter endpoint calculation**, not a historical-site or witness intercept. With no endpoint offsets, the finite hull envelope lies at Earth's geocenter and the endpoint screen rejects it. The screen now includes the assumed spherical hull radius: for explicit ICRF offsets it compares the hull envelope with conservative WGS84 inscribed/circumscribed-sphere bounds, reporting an orientation-dependent case as unresolved and a conservative clearance lower bound. As a geometry check, putting both endpoints at an ICRF offset of $(6388.137,0,0)$ km clears the circumscribed Earth bound by at least **9,996.234 m** for the assumed 3.766 m hull radius. This is an arbitrary inertial endpoint vector, not a surface site or historical witness position. The continuous BCE Earth/site/hazard clearance screen is not evaluated. The TDB mode allows explicit ICRF site-offset vectors but does not infer them, model ancient Earth orientation, or propagate a continuous Earth/site worldtube. The route planner treats `--beta-max 0.8` as a peak-speed cap and fits the C2 sinusoidal amplitude around the nonzero endpoint velocity. The recomputed profile has amplitude `0.799991196 c`, a stationary-point-refined peak of `0.799999920 c`, a clock lag of `2030.967558 years`, and an exterior duration of `17444.492 years`; the peak is kept just below the requested cap by a small numerical margin. It reaches `2961.513 light-years` and travels `5922.829 light-years` in total. The final extremum audit brackets roots of $d(|v|^2)/du$ on 4,096 intervals and bisects each sign-changing bracket; a separate 256-interval grid is used during the faster amplitude fit. This is a refined numerical extremum check, not a formal interval proof.

**TDB frame-consistency correction.** The first endpoint calculation mixed the raw TDB date difference with a mouth history solved in the target endpoint's instantaneous rest frame, producing a false **20,661.6 s** timing miss from relativity of simultaneity. The lag residual now compares quantities in the same target-rest chart, and the exit label is anchored back to the target-emission TDB epoch. Under the assumed stationary 10 km emitter-to-witness leg, the model reports a reception label of JD TDB `1719520.499999999929360` versus the requested `1719520.5`, an internal residual of about **−6.1 μs**. This is below the route integrator's roughly **7.2 μs** float resolution and is negligible beside the assumed range's **33.4 μs** light time; the printed reception label is not an ephemeris-based TDB forecast because no historical site/witness worldline or local time-transfer model is supplied. It is not evidence of microsecond-accurate navigation. Formation, the anchor-mouth worldtube, throat dynamics, and all route hazards remain unsolved. This extends the old timing-only mode to ephemeris-anchored geocenter endpoint states without upgrading the candidate to a navigation solution.

The local sighting screen also accepts an optional radial witness speed. In its one-dimensional flat model, use one local inertial chart and let $R$ be the source-to-witness distance at the nominal reception event $W$, $v_r$ the constant witness velocity relative to a stationary emitter along the ray (positive when receding), and $\delta t_e$ the source-emission error relative to $W-R/c$. Solving the null intersection with $x_w(t)=R+v_r(t-W)$ gives

$$
\delta t_W=\frac{\delta t_e}{1-v_r/c}.
$$

The default $v_r=0$ reproduces the stationary case. A measured velocity would still need a declared local frame and source-to-witness direction; this simple extension does not provide the missing Earth/site worldline or replace a curved-spacetime ray solve.

Reproduce the timing-only baseline with `python scripts/estimate_sighting_wormhole_route.py --control-jd-tdb 2461331.636217 --witness-jd-tdb 1719520.5`. Add `--earth-worldline` for the geocenter boundary-state calculation above. Adding `--wormhole-formation-jd-tdb -3911000` still gives only a date-ordering margin and cannot establish formation physics or an ancient Earth/site intercept.

**Worked kinematic scale (idealized).** Let the home-side mouth $A$ travel at constant speed $0.8c$ for one year of inertial-frame time outbound and one year inbound, with turnaround duration neglected. Then $\gamma=5/3$, the total exterior duration is 2 years, and

$$
\Delta_{\rm clock}=2\,\mathrm{yr}\left(1-\sqrt{1-0.8^2}\right)=0.8\,\mathrm{yr}\approx 2.52\times10^7\,\mathrm{s}.
$$

The idealized path length is 0.8 light-year each way. Its zero-duration turnaround jumps the velocity from $+0.8c$ to $-0.8c$, so it is an algebraic scale estimate and fails the book's continuous-tangent route requirement. Section 3.1 replaces the cusp with a smooth velocity history. Neither calculation is a propulsion design: the mouth's acceleration support, stresses, gravity, finite wormhole geometry, and source of the throat are all omitted. Smooth finite-duration motion must be included for any specified worldline. For comparison, the flat-space light-time across 384,400 km is approximately 1.282 s; a timelike exterior return across that separation takes longer. The toy lag greatly exceeds that kinematic lower bound, but this comparison alone proves neither a realizable wormhole nor a globally regular CTC spacetime.

Let a traveler enter mouth $A$ at exterior event $p_A$, cross a regular throat in finite proper time $\Delta\tau_w>0$, and exit at $B$ at event $p_B$. In the exterior charts, the matching may yield

$$
T_B(p_B)=T_A(p_A)-\Delta_{AB},
$$

where $\Delta_{AB}>0$ denotes an earlier exterior date at exit. This relation is shorthand for the full geometry's mouth identification, not a discontinuous update of $T$ along a globally valid chart. The worldline includes the approach to $A$, the finite throat traversal, and the departure from $B$; the traveler proper time increases throughout. Which traversal direction yields the earlier exit depends on mouth history and matching convention; derive the sign from those data rather than choosing it after route integration.

For a proposed past-directed traversal, call its entry mouth $I$ and exit mouth $O$, and define the positive offset $\Delta_{\rm past}=T_I(\text{entry})-T_O(\text{exit})$. Define $T_{\rm ext}$ as the exterior elapsed time from the exit event at $O$ to an actual intersection with the entry mouth $I$'s world-tube, computed along a specified future-directed timelike path in the full exterior geometry. The return event must precede the original entry event on $I$; a later timelike segment along the mouth world-tube must then reach that same entry event. A scalar mouth separation alone does not establish this intersection. Define the loop margin

$$
M_{\rm loop}=\Delta_{\rm past}-T_{\rm ext}.
$$

If $M_{\rm loop}>0$ and the specified path intersects $I$'s world-tube as described, the traveler returns to $I$ before the original entry event and can, in the idealized setting, follow a future-directed timelike segment along the mouth world-tube to that same event. If $M_{\rm loop}=0$, the path reaches the original entry event exactly; it is a closed timelike curve when the return path is timelike and the event, four-velocity, and tangent match at closure. If the return path is null, the equality case is only a closed null curve. $M_{\rm loop}<0$ means this proposed return route does not close to the past. A positive margin is only a kinematic closure test for that route, not proof the full spacetime is regular, stable, or physically sourced. If the mouth-offset and return-time uncertainties are bounded by $\sigma_\Delta$ and $\sigma_T$, respectively, a conservative robust condition for a strictly earlier return with room to match is $\Delta_{\rm past}-\sigma_\Delta>T_{\rm ext}+\sigma_T$. Otherwise classify closure as indeterminate rather than asserting a CTC.

If the mouths are separated by exterior distance $D$, and an exterior timelike return path from $O$ to $I$ takes duration $T_{\rm ext}$ in the relevant exterior chart, a closed timelike curve becomes possible when

$$
\Delta_{\rm past}\ge T_{\rm ext},
$$

with equality valid only if the return reaches the original entry event itself and the four-velocity/tangent matches there. A strictly positive loop margin is preferable for a robust route and for any finite wait or uncertainty allowance.

Because a massive traveler cannot cover distance $D$ in less than $D/c$ in a local inertial frame, $\Delta_{\rm past}>D/c$ is a necessary scale estimate for a CTC in a nearly flat, static exterior, not a complete condition in a curved or moving-mouth geometry. If the offset exceeds the minimum exterior travel time, a return segment and, if needed, a finite timelike waiting segment can close the curve. For an Earth–Moon center separation near the mean 384,400 km, the flat-space light-travel lower bound is about 1.282 s; a timelike return takes longer. This is only a scale illustration—actual mouth positions, trajectories, gravitational field, and throat transit determine the mission bound. The actual test is global: integrate the exterior and throat segments with one matched geometry and verify that the future-directed timelike curve returns to its initial event. A one-way earlier exit and a CTC are distinct claims. NASA/JPL reports the mean Earth–Moon distance as [384,400 km](https://www.jpl.nasa.gov/edu/resources/lesson-plan/modeling-the-earth-moon-system/).

### Full A.R.G.O. hull transit comparator: a continuous candidate

This is an optional comparison, not the reference mission: it asks whether the *whole material A.R.G.O.* could enter an earlier sky. The endoscope instead travels while the observatory stays at home. One mouth $A$ is attached to a target-side worldline; mouth $B$ is beside the vehicle at departure. A prior history makes $B$'s clock younger than $A$'s. At departure, the modeled traveler enters $B$, crosses the finite throat, and exits $A$ at an earlier exterior event. The traveler is not replaced or teleported: its proper time increases continuously through approach, throat, and exit, even though the exterior date assigned at the exit is earlier than at entry. Values in this comparator cannot be assigned to an endoscope without replacing the full-hull envelope and mass with a specified probe design.

Use the zero-redshift Ellis throat as a transparent local benchmark, with proper radial distance $\ell$:

$$
ds^2=-c^2dt_A^2+d\ell^2+(\ell^2+r_0^2)d\Omega^2.
$$

This is the Morris–Thorne shape $b(r)=r_0^2/r$ written in proper-distance coordinates. It is an exact static solution when sourced by a massless scalar with the wrong sign for its kinetic term (the Ellis drainhole); that source is a mathematical exotic-matter model, not a known stable substance ([Ellis, 1973](https://doi.org/10.1063/1.1666161)). The throat itself has no lapse gradient in this toy metric, so a hull moving radially at local speed $v(\ell)<c$ accumulates proper time

$$
\Delta\tau_{\rm hull}=\int_{\ell_B}^{\ell_A}\frac{d\ell}{\gamma(\ell)v(\ell)},\qquad \gamma=(1-v^2/c^2)^{-1/2}.
$$

The mouth-clock map needs a different transit quantity: $\delta_{\rm th}^{(A)}$, the amount by which the exit-mouth clock advances while the hull crosses. In this ultrastatic metric, $dt_A=d\ell/v(\ell)$, so $\delta_{\rm th}^{(A)}=\int d\ell/v(\ell)$; it is generally not equal to the hull's proper time. Let $A$ remain at rest in the selected exterior frame, and let the mouths have been synchronized before $B$'s relativistic round trip. At reunion, define $\Delta_{\rm clock}=T_{\rm entry}-\tau_B(T_{\rm entry})$. Under the ideal equal-mouth-clock identification, a $B\to A$ traveler exits when $A$'s clock reads

$$
T_{\rm exit}=T_{\rm entry}-\Delta_{\rm clock}+\delta_{\rm th}^{(A)}.
$$

The required lag for a target exit $T_H$ is therefore $\Delta_{\rm clock}=T_{\rm entry}-T_H+\delta_{\rm th}^{(A)}$, not merely the date difference. The traveler proper time remains separately computed by the timelike path integral. In a full solution, replace this ideal map with the integrated mouth matching, throat redshift, finite-mouth geometry, and moving-metric transit. The two exterior chart times need not form one global coordinate on a spacetime with closed timelike curves; the no-jump invariant is the single continuous traveler worldline with positive proper time and matched tangent at each chart transition.

The hull calculator can start from the **witness reception event** instead of requiring the user to precompute the earlier emission. With witness lookback $L_W$ and source-to-witness distance $D$, the zero-post-exit case sets the emission lookback to $L_E=L_W+D/c$; the throat exit and emission then coincide. With a modeled outside leg of duration $t_p$, the throat exit instead has lookback $L_X=L_E+t_p$, and the mouth lag includes both $t_p$ and the throat's $A$-clock advance. For the illustrative $L_W=2030.964437489177$ years, $D=10$ km, and 300-second throat crossing, the photon flight is $33.3564095\,\mu$s, the required exit is earlier than reception by that interval, and the ideal mouth lag is $2030.9644469956044$ years. The event ledger keeps the tiny emission-to-reception interval in decimal arithmetic; subtracting two absolute event labels thousands of years from the control event in ordinary floating point would lose several microseconds. The separate double-precision mouth-history integral reproduces the requested lag to about $7.2\,\mu$s for $\beta_{\max}=0.8$. Reproduce with `python scripts/estimate_hull_wormhole_transit.py --witness-lookback-years 2030.964437489177 --emitter-range-km 10 --transit-seconds 300 --beta-max 0.8 0.99 --mouth-profile sin`. The `--mouth-profile c2` option selects the endpoint-acceleration-continuous alternative. The output gives a latest pair-formation lookback for each speed profile; supply `--pair-formation-lookback-years` to test an assumed formation age. A passing gate establishes only date ordering. With only the scalar range, `destination_intercept` remains unresolved: distance/time arithmetic cannot prove a ray intersects a witness. To add a geometric check, provide `--emitter-position-km X Y Z --witness-position-km X Y Z` in the same inertial frame, with the witness position evaluated at the hull's emission event; optionally provide `--witness-velocity-km-s VX VY VZ`. The analytic flat-space solver intersects the future null ray with that constant-velocity witness line and reports the path length, flight time, and ray direction. This establishes only a Minkowski intercept. Gravity, Earth rotation/orbit, observer acceleration, matching the local post-exit curve to a historical Earth/site worldline, the hull's finite emitting surface, and the observed angular/brightness profile still need integration. These calculations do not solve the moving-mouth metric, historical Earth/site world-tube, or a real observer's trajectory.

**Photons-only timing comparator.** The same calculator now reports a separate direct-beacon estimate using the exact radial null crossing $L/c$ of its static Ellis throat instead of the hull's timelike crossing. In the example above, with no post-exit leg and no finite target-side pulse, emission and exit epochs coincide in the timing model; the scalar 10 km range gives a $33.3564\,\mu$s light-time estimate, but supplies no ray direction or witness interception. The throat-photon contribution is $33.3564$ ns and the required mouth lag is about $2030.964437489178$ years. The 300-second hull crossing makes the material-route lag about 300 seconds larger. If a post-exit hull segment or finite pulse is enabled, the material calculator's source-to-witness ray begins at the later emission event, so it no longer establishes a ray from the throat exit; the JSON marks the photons-only result as a counterfactual timing scale in that case. This is the useful difference between “the saucer crosses the throat” and “only its beacon photon crosses.” Even when the event dates coincide, the comparator assumes a static throat attached to an independently prescribed moving-mouth history; it is not a same-photon solution in one dynamic metric, and it does not model the dark-matter endoscope.

For this optional check, set the emission event to $(t,\mathbf x)=(0,\mathbf x_e)$ and model the witness locally as $\mathbf x_w(t)=\mathbf x_{w0}+\mathbf v_wt$. The future null intercept satisfies $c^2t^2=\lVert\mathbf x_{w0}-\mathbf x_e+\mathbf v_wt\rVert^2$, whose positive root is

$$
t_{\rm hit}=\frac{\mathbf r\cdot\mathbf v_w+\sqrt{(\mathbf r\cdot\mathbf v_w)^2+(c^2-v_w^2)r^2}}{c^2-v_w^2},\qquad \mathbf r=\mathbf x_{w0}-\mathbf x_e.
$$

This is an actual solved light-cone intersection within the stated local model. It does not yet connect that ray to an Earth site trajectory in the historical Solar System or demonstrate that A.R.G.O. can reach $\mathbf x_e$.

For a reproducible moving-observer example, set the throat exit/emitter at $(0,0,0)$ km, put the witness at $(10,0,0)$ km at emission, and give it a constant $+30$ km/s radial velocity. The flat solver finds $t_{\rm hit}=33.3597478\,\mu$s and a path length of $10.00100079$ km, rather than the stationary-observer values $33.3564095\,\mu$s and 10 km. If the witness event is fixed at a lookback of $2030.964437489177$ Julian years, the source event must be earlier by the computed flight time; the direct-photon timing comparator then adds the static 10 m throat crossing of $33.3564$ ns. The JSON preserves these small event differences in decimal-year fields because a single binary floating-point year value cannot resolve tens of microseconds at a 2,000-year epoch. Reproduce with `python scripts/estimate_hull_wormhole_transit.py --witness-lookback-years 2030.964437489177 --transit-seconds 300 --emitter-position-km 0 0 0 --witness-position-km 10 0 0 --witness-velocity-km-s 30 0 0 --beta-max 0.8`. This verifies a future null intersection with one prescribed inertial observer in flat spacetime; it says nothing about the Earth's ancient orbit, the mouth placement, or the actual throat-to-exterior photon map.

The same solver can map a **continuous apparent motion** rather than one flash. As a deliberately artificial track fixture, let the material hull exit at $(0,0,0)$ km, follow the modeled smooth 100 km post-exit leg along $+x$ over 1,000 s, and view it from a stationary observer at $(0,10{,}000,0)$ km. The 201 sampled retarded rays span $0.57294^\circ$ on the observer's sky, with a maximum adjacent-sample rate of $3.87$ arcseconds per second. The predicted arrival times are strictly ordered; the observer sees the sampled interval over $1{,}000.000002$ s, with adjacent reception intervals from 5.000000000 to 5.000000020 s. Across this sample, the finite-interval relation $\Delta\tau_{\rm em}/\Delta\tau_{\rm obs}$ agrees with the mean endpoint Doppler frequency ratio to a maximum relative discrepancy of about $4.2\times10^{-13}$. This is a numerical consistency check for the flat retarded-ray calculation, not a continuous error bound. Using the orientation-independent sphere enclosing the drawn 7.22 m by 7.22 m by 2.134 m visible envelope gives a maximum apparent diameter of about $0.215$ arcseconds at 10,000 km. At a reference wavelength of 550 nm, the ideal Rayleigh aperture needed to resolve even this envelope bound is about $0.643$ m; a hypothetical 1 cm circular aperture has a diffraction-resolution margin of only $0.0156$. That comparison excludes atmospheric seeing, aberrations, contrast, photon noise, and perception. It is only an angular upper bound from the sample points: it is not the saucer's projected silhouette, does not bound unsampled angular acceleration, and says nothing about brightness or detection. Reproduce with `python scripts/estimate_hull_wormhole_transit.py --witness-lookback-years 2030.964437489177 --transit-seconds 300 --post-exit-duration-seconds 1000 --post-exit-start-position-km 0 0 0 --emitter-position-km 100 0 0 --witness-position-km 0 10000 0 --beta-max 0.8 --observation-wavelength-nm 550 --observer-aperture-m 0.01`. The retarded track and apparent size still belong to flat space after a prescribed throat exit; neither establishes that the route or sighting exists in a solved chronology-violating spacetime.

An optional optical-budget screen makes the brightness assumption visible. Supply a hypothesized isotropic-equivalent optical power and/or an irradiance threshold chosen for a particular observing setup. At each retarded sample the calculator reports the static reference $F=P_{\rm iso}/(4\pi R^2)$, monochromatic photon flux at the selected wavelength, ideal photons collected by the supplied circular aperture, and power needed to reach the selected threshold. For example, append `--hull-isotropic-equivalent-optical-power-w 1000 --observer-irradiance-threshold-w-m2 1e-8` to the command above to explore those inputs; these values are editable examples, not measured properties of A.R.G.O. or universal human-vision limits. The arithmetic assumes isotropic-equivalent power and ignores relativistic beaming and time dilation, spectral shape, hull reflectance or emissivity, beam pattern, intervening matter, atmospheric transmission, detector efficiency, background light, and visual perception. Thus it is an inverse-square scale comparison only. It cannot determine whether a witness would see the object. For a passive hull, the required missing input is the illumination and its reflected optical power; for a self-lit hull, it is the emitted power and spectrum.

The calculator can insert a continuous **post-exit hull leg** before the light is emitted. Give `--post-exit-start-position-km X Y Z` for the throat-exit point, `--emitter-position-km X Y Z` for the later emission point, and `--post-exit-duration-seconds Δt`. Coordinates use one local Cartesian frame with $+x$ aligned to the throat's outward exit normal. A quintic-Hermite worldline matches the endpoint positions and velocities while imposing zero coordinate acceleration at both ends. It therefore joins the modeled inertial throat tangent with continuous position, velocity, and acceleration, and can join the default tapered light pulse with the same continuity. Its velocity is a quartic Bezier curve; recursive subdivision of its five derivative controls certifies the entire segment is timelike. If the curve cannot be certified subluminal, the calculator rejects it. The throat-to-chart identity position/tetrad map and the forces that create the interior curve remain assumptions.

An optional preliminary collision screen accepts `--earth-center-position-km X Y Z` in the same frame. It treats Earth as a sphere with default radius 6,378.137 km (the WGS84 equatorial radius, which encloses the reference ellipsoid), adds any `--terrain-margin-m`, and inflates the centerline by a 3D sphere enclosing the illustrated circular planform (assuming both horizontal spans are no larger than its stated diameter) and visible height. A sampled intersection rejects the candidate. A positive clearance is reported as certified only when the minimum sample distance minus a speed-based between-sample bound is still positive. This is a sphere/visible-hull screen: it does not know local terrain, structures, the buried compartment, or the rotating Earth-fixed surface. An endpoint-only check cannot clear the path between exit and emission.

Additional spheres can be supplied with repeatable `--spherical-hazard X Y Z VX VY VZ R` options. Each center is placed at the throat-exit event and moves at the supplied constant velocity in the shared chart. The reported signed clearance is $d_{\rm clear}(t)=\lVert\mathbf x_{\rm hull}(t)-\mathbf x_{\rm obstacle}(t)\rVert-R_{\rm obstacle}-R_{\rm hull}$. Negative values mean the bounding spheres overlap; a positive full-segment lower bound means clearance only for the modeled constant-velocity sphere. The throat-to-chart identity map, fixed Earth center, and these obstacle worldlines are assumptions, not derived global geometry.

For a synthetic local example, set the throat exit at $(0,0,0)$ km and the emission point at $(1,0,0)$ km, 100 seconds later. With the model's throat-tangent start speed and a stationary endpoint, the quintic segment has about 100 seconds of hull proper time, a sampled peak speed of $0.01874$ km/s, and a full-curve speed bound of $0.04994$ km/s, less than $2\times10^{-7}c$. Both endpoint proper accelerations are zero. This demonstrates a C2 timelike egress curve under the flat local assumptions. It is not a route to the surface of ancient Earth or to a measured UFO event.

The optional `--plan-hazard-avoiding-route` flag turns that fixed-duration egress into a deterministic local route search. It starts with the quintic direct route, finds the worst certified-clearance event, then adds compact C2 $\cos^4$ detours centered at that event. The bump and its first two derivatives vanish at its support edges, so endpoint position, velocity, and acceleration remain fixed. Candidate routes are accepted only if their complete velocity curve stays subluminal and every listed sphere has a positive continuous clearance lower bound. The search tries a finite set of directions and stops when it finds a route or cannot improve its worst clearance. It is not globally optimal, and it does not impose a crew-acceleration or actuator limit.

For a reproducible obstacle case, route from $(0,0,0)$ km to $(1,0,0)$ km in 100 s with a stationary 100 m-radius sphere centered at $(0.5,0,0)$ km:

```sh
python scripts/estimate_hull_wormhole_transit.py --lookback-years 1 --emitter-position-km 1 0 0 --post-exit-start-position-km 0 0 0 --post-exit-duration-seconds 100 --spherical-hazard 0.5 0 0 0 0 0 0.1 --plan-hazard-avoiding-route
```

The planner adds a $110.729$ m detour in the $-z$ direction near the encounter. The resulting path has a sampled peak speed of $0.01874$ km/s, a conservative full-curve bound of $0.06386$ km/s, and a positive full-segment clearance lower bound of $5.19$ m after including the hull envelope. Its sampled peak proper acceleration is about $0.627$ m/s$^2$. The route reaches the requested endpoint with zero endpoint acceleration and retains a C2 join to the modeled throat exit; acceleration and force limits are still not specified. Reproducible geometry and a positive bound apply only to this synthetic constant-velocity sphere, not to the time-dependent Earth site or the complete mission.

For the separate collision-screen illustration, put the spherical Earth center at $(0,0,0)$ km and the throat exit at $(6379.137,0,0)$ km—one kilometer above the model surface—with an emission point one meter farther outward after 100 seconds. Using the default hull envelope, the conservative full-segment clearance lower bound is about $0.99478$ km, so this candidate clears the spherical Earth in the local model. Moving the same path to the Earth center produces a sampled hull-envelope intersection and rejects the candidate. Neither example includes real topography or proves an Earth-site route.

A second synthetic case adds a 100 m-radius obstacle at $(0.5,-1,0)$ km moving at $(0,0.02,0)$ km/s while the hull follows the synthetic one-kilometer egress. The obstacle crosses the hull path near its midpoint; the sampled minimum hull clearance is $-0.104885$ km, so the candidate is rejected. This demonstrates collision rejection for one moving sphere, not a complete asteroid, satellite, or planetary ephemeris screen.

The timing ledger now distinguishes throat exit, later emission, and witness reception. For witness lookback $L_W$, photon flight $t_\gamma$, post-exit coordinate duration $t_p$, and throat-mouth clock advance $\delta_{\rm th}$, the required external mouth-clock lag is $\Delta=L_W+t_\gamma+t_p+\delta_{\rm th}$. Thus a nonzero external leg moves the throat exit farther into the past while the onboard hull worldline still advances continuously toward the sighting event.

As a numeric illustration only, place the emitter at $(0,0,0)$ km and a witness at $(0,10{,}000,0)$ km, moving away along $+y$ at $0.465$ km/s. The computed ray meets that observer after $0.0333564613$ s and travels $10{,}000.01551$ km; a static-observer estimate would miss the moving endpoint by about 15.5 m. This is a synthetic flat-frame check, not Phoenix Lights geometry.

One ray establishes only one possible sighting instant. When a post-exit hull worldline is supplied, the calculator now projects 201 points from that candidate curve to one inertial witness. At each sampled emission event $(t_i,\mathbf x_i)$, it solves the retarded intercept with the observer line $\mathbf x_W(t)=\mathbf x_W(T)+\mathbf v_W(t-T)$:

$$
\Delta t_i=
\frac{\mathbf R_i\cdot\mathbf v_W+
\sqrt{(\mathbf R_i\cdot\mathbf v_W)^2+(c^2-v_W^2)|\mathbf R_i|^2}}
{c^2-v_W^2},
\qquad
\mathbf R_i=\mathbf x_W(t_i)-\mathbf x_i.
$$

It then aberrates each photon direction into the witness's instantaneous rest frame and reports reception time, witness proper time, range, and the sampled angular track. The same null ray gives the special-relativistic frequency ratio

$$
\frac{\nu_W}{\nu_E}=
\frac{\gamma_W(1-\boldsymbol\beta_W\cdot\mathbf n)}
{\gamma_E(1-\boldsymbol\beta_E\cdot\mathbf n)},
$$

where $\mathbf n$ is the photon's propagation direction in the shared inertial chart, and $\boldsymbol\beta_E,\gamma_E$ and $\boldsymbol\beta_W,\gamma_W$ are the emitter and witness velocities and Lorentz factors at emission and reception. The output applies this ratio to a reference 550 nm emitted wavelength; it does not assume that A.R.G.O. emits at that wavelength. The corresponding photon-energy ratio is the same frame-to-frame measurement, not energy created during flight. Local energy-momentum conservation at emission still requires the complete radiation pattern and its recoil on the emitter or field; the prescribed cubic hull path does not include that backreaction. This makes a moving source and moving witness observable in one declared flat chart; it is still only a geometry and kinematic projection. A sighting prediction also needs the ship's emitting surface and attitude, radiance and spectrum, atmospheric propagation, and a real witness worldline. Absolute brightness remains a separate, assumed-source problem, and the maximum angular rate is a sampled finite-difference maximum, not a continuous bound.

Reproduce the synthetic check with the hull-throat calculator using: --lookback-years 1 --witness-lookback-years 1 --throat-radius-m 100 --post-exit-duration-seconds 100 --post-exit-start-position-km 0 0 0 --emitter-position-km 0.01 0 0 --witness-position-km 10 10 0 --witness-velocity-km-s 0 0.465 0.

This arbitrary example yields 201 retarded track points, a total sampled angular path of $2.0893$ rad, and a maximum adjacent-sample angular rate of $0.04653$ rad/s. It checks the null-intercept and aberration bookkeeping; it is not a reconstruction of a historical report.

#### Local recoil from the light that makes the sighting

The separate light-budget example gives 22 mJ of visible output for its illustrative $m_{\rm AB}=-2$, 1 km, $10^\circ$ cone, 10 s case. If that pulse is emitted by a 1 kg craft-plus-energy-store initially at rest in its own frame, uniform power per solid angle in the cone gives the net photon momentum fraction

$$
f_p=\langle\cos\theta\rangle=\frac{1+\cos\alpha}{2},\qquad p_\gamma c=f_pE_\gamma.
$$

Four-momentum conservation then fixes the remnant:

$$
E_R=Mc^2-E_\gamma,\qquad
M_fc^2=\sqrt{E_R^2-(f_pE_\gamma)^2},\qquad
\frac{v_R}{c}=\frac{f_pE_\gamma}{E_R}.
$$

The hull calculator accepts the emitting source rest mass, cone energy, and half-angle to report the **instantaneous-pulse** recoil screen. Reproduce that limit with --emission-source-rest-mass-kg 1 --emitted-cone-energy-j 0.022 --emission-cone-half-angle-deg 10. It gives $p_\gamma=7.28\times10^{-11}\,\mathrm{kg\,m\,s^{-1}}$ and recoil speed $7.28\times10^{-11}\,\mathrm{m\,s^{-1}}$ opposite the beam axis. This tiny value is conditional on the 1 kg input; the A.R.G.O. mass is unknown. A broader cone reduces net recoil, reaching zero for isotropic emission, while any directed witness beam carries net momentum.

An optional --emission-duration-proper-s 10 resolves that same 22 mJ as a finite pulse in the emitter's proper time. The default `sin2` envelope is $P(\tau)=2E\sin^2(\pi u)/T$, where $u=\tau/T$; it starts and ends at zero power. Its cumulative emitted-energy fraction is $q(u)=u-\sin(2\pi u)/(2\pi)$, so $M(\tau)=M_0-Eq(u)/c^2$ and $\chi(\tau)=f_p\ln[M(\tau)/M_0]$. Integrating $dx/d\tau=c\sinh\chi$ and $dt/d\tau=\cosh\chi$ gives a continuous local worldline with zero recoil acceleration at both pulse boundaries. `--emission-pulse-envelope constant` retains the abrupt constant-power pulse only as a comparison. For the 1 kg, 10-degree example, the smooth pulse gives final local speed $7.28\times10^{-11}$ m/s, maximum proper acceleration about $1.46\times10^{-11}$ m/s$^2$, and displacement about $-3.64\times10^{-10}$ m along the recoil axis. The final speed depends on total radiated energy and cone, while displacement depends on how the power is timed. The instantaneous-pulse fields remain a separate comparison and should not be read as the finite pulse's global-frame state. The finite result reports its photon energy in the initial craft frame by transforming each infinitesimal emission before integration.

When the pulse duration and an emitter position are supplied, the calculator Lorentz-boosts 201 samples of that local segment into the same flat chart as the exit route. Its endpoint position and velocity continue from the pulse-start event, and its acceleration starts and ends at zero under the default envelope. The quintic egress curve also sets endpoint acceleration to zero, so the default tapered pulse joins it with continuous position, velocity, and acceleration. A synthetic 1 m egress over 10 seconds ending at rest reports zero endpoint acceleration; selecting the abrupt `constant` pulse instead correctly flags a pulse-start acceleration discontinuity. The post-pulse join remains unverified until a following worldline is specified. The retarded sighting track uses the moving source samples throughout the pulse, and transforms each observer-directed ray back into the emitter rest frame to test whether it lies within the selected beam cone. Only in-cone samples contribute to the angular-track summary; every candidate sample remains available with its in-cone flag. For a 10-second pulse beginning at the example throat exit speed $0.0333$ m/s, the chart displacement is $0.333333332969$ m: the ordinary drift is about 0.333333333333 m, while recoil shifts it by roughly $0.36$ nm. If the example witness is 10 km along the beam, all sampled rays remain inside the 10-degree cone, and the final light flight is about 33.3553 microseconds. The event ledger includes the pulse's 10-second coordinate duration before the final emission event. Reproduce the coupled track with `python scripts/estimate_hull_wormhole_transit.py --lookback-years 1 --witness-lookback-years 1 --emitter-position-km 0 0 0 --witness-position-km 10 0 0 --post-exit-start-position-km 0 0 0 --emission-source-rest-mass-kg 1 --emitted-cone-energy-j 0.022 --emission-cone-half-angle-deg 10 --emission-duration-proper-s 10 --emission-beam-axis-unit-vector 1 0 0`.

This is the first explicit feedback from sighting light into the modeled hull motion, but its scope is local and conditional. The pulse starts at the supplied emission-position endpoint; it does not re-solve the route after the pulse, model finite-hull orientation or internal forces, or carry recoil through the time-shifted throat. The photon-cone check is geometric; brightness, spectrum, atmosphere, and visual perception remain unmodeled. A ray outside the cone is marked outside the modeled emission pattern, rather than counted as part of the sighting. For each listed constant-velocity sphere, the pulse collision screen bounds craft speed using rapidity composition: if its chart speed at pulse start has rapidity $\eta_0$ and its local recoil changes rapidity by $\chi$, the chart speed is bounded by $v_h\le c\tanh(\eta_0+|\chi|)$. Adding obstacle speed gives a relative-speed bound. Distance to the inflated sphere is 1-Lipschitz, so the minimum sampled clearance minus half the largest sample interval times that relative-speed bound is a conservative lower bound for the entire pulse. A positive lower bound certifies this pulse against the stated spherical hull envelope; a nonpositive lower bound leaves clearance unresolved, and any sampled intersection rejects it. In the 10-second, 22 mJ example, the maximum interval is 0.05 s and the hull-speed bound is $3.33\times10^{-5}$ km/s, giving an 0.833 mm between-sample margin against a stationary sphere. A synthetic obstacle moving at 200 km/s passes through the path between samples: no sample overlaps it, but the lower bound is $-6.39$ m, so the result remains unresolved. This is a local exterior-segment certificate, not a complete mission hazard proof.

This balances the photons against a material craft and its local energy store. The finite segment assumes a one-dimensional flat local frame, a fixed beam axis, the declared proper-time power envelope, and no external force or torque. It is boosted into the mission chart from the specified pulse-start four-velocity, but is not transformed through the exit-mouth tetrad or fed into a post-pulse return-through-throat solution. If the field creates the photons at the historical event, its stress-energy must replace the material-source balance; if A.R.G.O. emits them itself, the route after the pulse and any return path still need to be re-solved with the recoil.

The hull segment and the static exterior junction must also share the same endpoints. In the Ellis shape, $R^2=\ell^2+r_0^2$; therefore a 10 m mouth-to-mouth proper path with $r_0=5$ m meets the junctions at $\ell=\pm5$ m and areal radius $R=\sqrt{50}=7.071$ m. The earlier calculator default of $R=10$ m put the junctions at $\ell=\pm8.660$ m, making the static throat segment 17.321 m long while the timed hull path covered only 10 m. That was a geometry mismatch, not a rounding detail. The calculator now derives $R$ from the selected path length, rejects inconsistent explicit radii, and the interactive no longer lets the junction move independently of the hull's crossing interval. In the corrected default static match, the cut coordinate is 5 m and the required surface energy density is $-3.989\times10^{41}\,\mathrm{J\,m^{-2}}$ per mouth, with $+1.995\times10^{41}\,\mathrm{J\,m^{-2}}$ tangential pressure. This repairs endpoint bookkeeping only; it does not supply the accelerated translating-mouth source or a finite-body junction crossing.

#### A five-minute passage and its source bill

Take the concept rendering's $7.224$ m outer footprint and $2.134$ m above-grade height as the known visible dimensions of a detachable-craft proxy; the buried compartment and moving boundary are not dimensioned. To avoid choosing a favorable orientation, enclose the visible width-height rectangle in a circle of radius $R_h=\tfrac12\sqrt{(7.224\,\mathrm m)^2+(2.134\,\mathrm m)^2}=3.766$ m. In the throat's minimum cross-section, a $r_0=5$ m Ellis throat gives this **conservative visible-envelope proxy** a centered radial margin of $r_0-R_h=1.234$ m. This is a bounding-circle screen, not an embedding of the actual dome, legs, solar panels, hatch, supports, or buried room; the full-installation clearance remains unknown. Let the finite benchmark passage run from $\ell=-5$ m to $+5$ m, a 10 m proper length, in 300 s. The static Ellis-to-flat junctions are placed at those same endpoints, which gives mouth areal radius $R=\sqrt{r_0^2+5^2}=7.071$ m. The ship moves at only $0.0333$ m/s locally and accumulates five minutes of proper time. There is no superluminal local motion.

The constant-speed solution can be checked directly without assigning a date jump. For throat proper length $L$ and requested hull proper duration $\tau$, normalization gives

$$
\beta\gamma=\frac{L}{c\tau},\qquad
v=\frac{L}{\sqrt{\tau^2+(L/c)^2}},\qquad
\Delta t_A=\frac{L}{v}=\gamma\tau=\sqrt{\tau^2+(L/c)^2}.
$$

For $L=10$ m and $\tau=300$ s, $v=0.0333333$ m/s and $\gamma-1\approx6.18\times10^{-21}$, so the target-mouth clock advances by $\Delta t_A-\tau\approx1.86\times10^{-18}$ s in this ultrastatic, constant-speed toy throat. Thus the probe accumulates 300 s continuously while the target-side clock also advances continuously by 300 s to ordinary display precision. The *earlier exterior epoch* comes from the previously generated inter-mouth clock offset, not from skipping this transit interval. A real dynamic throat can add redshift and moving-boundary terms; replace this local relation with its integrated metric and mouth matching rather than retaining the toy value.

The benchmark now publishes the local hull-center worldline explicitly. For constant local radial speed $v$, parameterize it by traveler proper time $\tau$ as $\ell(\tau)=-L/2+\gamma v\tau$ and $t_A(\tau)=\gamma\tau$, with $0\leq\tau\leq L/(\gamma v)$. Since the local throat metric is $ds^2=-c^2dt_A^2+d\ell^2+r^2(\ell)d\Omega^2$, this gives $ds^2=-c^2d\tau^2$: a continuous timelike radial geodesic, not a superluminal jump. The calculator reports this parameterization and its endpoint times. This is an exact centerline only within the static local throat; the exterior mouths and the global event-identification map are still separate toy pieces, and the finite saucer is not a rigid-body solution.

At each **static** cut, the centerline tangent can also be matched locally if the exterior time and outward-normal tetrads are identified with those of the truncated Ellis throat. Write the orthonormal four-velocity components as $(u^{\hat 0}/c,u^{\hat n}/c)$. At the B entry mouth, the external hull velocity points inward, so both exterior and throat components are $(\gamma,-\gamma v/c)$. At the A exit mouth, it points outward, so both are $(\gamma,+\gamma v/c)$. In either case, $-(u^{\hat 0}/c)^2+(u^{\hat n}/c)^2=-\gamma^2+\gamma^2v^2/c^2=-1$. This removes a local centerline tangent jump from the *static benchmark*. The result assumes zero mouth velocity at the join and the stated normal/tetrad map; it does not match the accelerated mouth's metric, Earth-fixed orientation, transverse frame transport, or any exterior route to a witness. The interactive `c2` mouth profile also sets endpoint acceleration to zero, while `sin` has a finite acceleration step when joined to static segments. Both remain prescribed kinematics rather than a solution of the Einstein equations.

The finite mouth junctions add a second tidal effect that the smooth-throat curvature does not include. At one static Ellis-to-flat shell the transverse curvature jump is $J=1/R-\ell_m/R^2$. For a radially moving object, the thin-shell limit gives a transverse relative-velocity impulse per unit separation $\Delta v_\perp/\Delta x_\perp=\gamma vJ$ in SI units; the source derivation reports the corresponding $c=1$ expression and explains why peak acceleration is undefined for a zero-thickness layer ([Rubín de Celis & Simeone, 2021](https://doi.org/10.1140/epjc/s10052-021-09743-z)). At the matched default, $J=0.04142\,\mathrm{m^{-1}}$ and $v=0.0333\,\mathrm{m\,s^{-1}}$, yielding $1.381\times10^{-3}\,\mathrm{s^{-1}}$ per unit transverse separation, or a **formal** $9.97\times10^{-3}\,\mathrm{m\,s^{-1}}$ across the 7.224 m visible width at each shell. That width is 1.022 times the 7.071 m mouth radius, far outside a small-separation regime, so the hull-scale number is uncontrolled rather than a safety result. That per-junction screen does not by itself combine the two impulses or determine the finite body's stress response. The following conditional static-throat screen makes an explicit no-twist angular-basis assumption; it still does not model the accelerated global mouth tetrads. A finite-thickness junction model is needed to predict a peak acceleration or crew loading.

The calculator now propagates an explicitly conditional two-shell Jacobi screen: start with zero relative transverse velocity in the flat B-side exterior, apply the entry-shell jump, solve the exact linear Jacobi equation through the smooth Ellis segment, then apply the exit-shell jump using the static throat's shared angular basis. With the default inputs, this first-order extrapolation expands 7.224 m to 10.782 m at the throat center and 23.272 m just before the exit shell; after the exit-shell kick, the formal relative transverse speed is 0.1438 m/s. The extrapolated exit width is 1.646 times the mouth diameter. These numbers are **not** a prediction that the real hull fails or collides: the input width/radius is already 1.022, so the neighboring-point Jacobi approximation is uncontrolled from entry. They do show why it is inconsistent to claim safe hull passage from the centerline or from the smooth-throat-only Jacobi curve. The new curve assumes no twist in the static throat's angular identification; it does not supply the moving mouths' transverse tetrads or a finite-body stress calculation.

A scale variation shows the tradeoff rather than removing it. Keeping the 10 m throat path and the 7.224 m hull width, increasing the throat radius from 5 m to 100 m reduces the width-to-mouth-radius ratio from 1.022 to 0.0721. The conditional Jacobi screen then gives 7.576 m at the throat center and 7.947 m before the exit shell, instead of 10.782 m and 23.272 m. This enters the model's stated $w/R<0.1$ small-body regime, so the linearized *size* approximation is better controlled; it is still not a rigid-body, shell-thickness, structural-load, or safe-passage calculation. The corresponding Ellis bulk's integrated Eulerian source-energy magnitude rises from $1.06\times10^{28}$ kg-equivalent ($0.00532M_\odot$) to $2.12\times10^{29}$ kg-equivalent ($0.106M_\odot$). This is a static-slice source integral, not ADM mass or a buildable energy budget. The 100 m case is therefore a useful design trade study: it improves the finite-size expansion parameter by spending twenty times the Ellis source-energy scale, while leaving the dynamic mouth junction and exterior route unsolved.

The same static metric lets us estimate one local tidal scale. The Ellis–Bronnikov proper-radial metric has $r(\ell)=\sqrt{\ell^2+r_0^2}$ ([metric form](https://link.springer.com/article/10.1140/epjc/s10052-022-10249-5)); differentiating gives $r''=r_0^2/r^3$, so its static-frame transverse curvature is $R_{\hat\ell\hat\theta\hat\ell\hat\theta}=-r''/r=-r_0^2/(\ell^2+r_0^2)^2$, while the time-space component is zero. For a radial geodesic crossing at constant local speed $v$, a boost into the hull's frame gives the magnitude of the transverse geodesic-deviation gradient

$$
\mathcal T_\perp(\ell)=\frac{c^2\gamma^2\beta^2r_0^2}{(\ell^2+r_0^2)^2}=\frac{\gamma^2v^2r_0^2}{(\ell^2+r_0^2)^2},\qquad \mathcal T_\perp(0)=\frac{\gamma^2v^2}{r_0^2}.
$$

For a small transverse separation $\xi$, geodesic deviation gives the relative-acceleration scale $|\Delta a_\perp|\simeq\mathcal T_\perp|\xi|$. The leading-order relative-velocity change per unit separation through $-L/2\le\ell\le L/2$ is

$$
\frac{|\Delta v_\perp|}{|\xi|}=\gamma v r_0^2\int_{-L/2}^{L/2}\frac{d\ell}{(\ell^2+r_0^2)^2}=\gamma v r_0^2\left[\frac{x}{r_0^2(x^2+r_0^2)}+\frac{\arctan(x/r_0)}{r_0^3}\right],\qquad x=L/2.
$$

For a finite **freely falling radial geodesic congruence**, spherical symmetry gives a second, exact screen: material test points at fixed angular separation $\Delta\theta$ have transverse arc width $w(\ell)=r(\ell)\Delta\theta$. If their width at entry $\ell=-L/2$ is $w_{\rm in}$, then

$$
w(\ell)=w_{\rm in}\frac{\sqrt{\ell^2+r_0^2}}{\sqrt{(L/2)^2+r_0^2}},\qquad
w_{\rm center}=w_{\rm in}\frac{r_0}{\sqrt{(L/2)^2+r_0^2}},\qquad
\frac{|\dot w|_{\rm entry,exit}}{w_{\rm in}}=\frac{\gamma v(L/2)}{(L/2)^2+r_0^2}.
$$

This tracks the exact arc separation of radial test geodesics in the static metric, not a rigid saucer. The chosen fixed-angle congruence already has nonzero relative transverse velocity at the entry section; it is not matched to a hull that enters rigid and comoving. A real hull needs boundary conditions for its material points and, if kept rigid, internal stresses or applied forces, none of which this geodesic example calculates.

To match the **initially comoving** entry condition at first order, solve the Jacobi equation with $\xi(-x)=w_{\rm in}$ and $d\xi/d\ell|_{-x}=0$:

$$
\frac{d^2\xi}{d\ell^2}-\frac{r_0^2}{(\ell^2+r_0^2)^2}\xi=0,\qquad
\xi(\ell)=w_{\rm in}\left[\left(1+\frac{x\theta}{r_0}\right)\frac{r(\ell)}{R}+\frac{x}{R}\frac{r(\ell)}{r_0}\arctan\!\left(\frac{\ell}{r_0}\right)\right],
$$

where $R=\sqrt{x^2+r_0^2}$ and $\theta=\arctan(x/r_0)$. This uses the two exact Jacobi basis solutions $r(\ell)$ and $[r(\ell)/r_0]\arctan(\ell/r_0)$, but the separation remains a **linearized** description of neighboring paths.

At $r_0=5$ m, $L=10$ m, $\tau_{\rm hull}=300$ s, and visible width $w_{\rm in}=7.224$ m, the throat-center gradient is $4.44\times10^{-5}\,\mathrm{s^{-2}}$, or $3.21\times10^{-4}\,\mathrm{m\,s^{-2}}$ across $w_{\rm in}$. The linearized bulk impulse is $8.57\times10^{-3}\,\mathrm{s^{-1}}$ per metre, or $0.0619\,\mathrm{m\,s^{-1}}$ if extrapolated across the full width; since $w/r_0=1.445$, that expansion is uncontrolled. The fixed-angle geodesic congruence compresses from 7.224 m to 5.108 m at throat center, then returns to its initial width; it starts with 0.0241 m/s of relative transverse velocity. The smooth-interior Jacobi field with zero entry velocity instead grows to 9.120 m at center and 18.571 m at exit, with exit relative speed 0.0860 m/s; it omits both shell impulses. The shell-conditioned result above starts with zero relative speed just outside the entry mouth and includes both static shell kicks. These different values follow from different boundary conditions and geometry layers; none is a material-body prediction. The comparison shows why a hull solution needs specified material-point boundary conditions and a force/stress model. The bulk screens describe the smooth, static Ellis interior. The separate shell screens address only the ideal static junctions; none includes accelerated-mouth tides or finite-thickness junction dynamics.

As a scale check, imposing the heuristic $w/r_0<0.1$ requires $r_0>72.24$ m for the 7.224 m visible width. At $r_0=72.24$ m, the same static Ellis model's integrated negative source-energy slice is about $1.37\times10^{46}$ J in magnitude, or 80.5 Jupiter-mass equivalents. This is not ADM mass, stored energy, or a construction budget; it is the slice integral for the phantom-supported static metric. A larger throat moves the Jacobi estimate into a smaller-body regime but increases this source integral linearly with $r_0$ and leaves the dynamic-mouth and source-stability problems untouched.

The $w/r_0=0.1$ heuristic is not a safety threshold, and the coupled shell/Jacobi screen shows that it still permits substantial formal distortion. The table sweeps throat radius while holding the 10 m path, 300 s crossing, hull width, static flat matching, and no-twist transverse frame fixed. Widths and speeds are first-order model outputs; the source column is the magnitude of the phantom Ellis static-slice integral, not an ADM mass or buildable energy.

| Throat radius $r_0$ | Entry width / mouth radius | Formal width before exit | Change from 7.224 m | $|E_{\rm slice}|$ | Jupiter-mass equivalent |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 72.24 m | 0.0998 | 8.225 m | +13.9% | $1.37\times10^{46}$ J | 80.5 |
| 722.4 m | 0.0100 | 7.324 m | +1.38% | $1.37\times10^{47}$ J | 805 |
| 1,000 m | 0.00722 | 7.296 m | +1.00% | $1.90\times10^{47}$ J | 1,114 |

This tradeoff does not identify a viable design window. Even where the neighboring-point approximation is better controlled geometrically, the source is still the unstable wrong-sign scalar, the shell is still idealized, and the dynamically moving mouths are still absent. The interactive throat-radius control now extends to 1,000 m so readers can inspect this source-versus-distortion scale directly.

Einstein's equation for this exact shape requires the static-frame energy density

$$
\epsilon(\ell)=-\frac{c^4}{8\pi G}\frac{r_0^2}{(\ell^2+r_0^2)^2},\qquad
p_\ell(\ell)=-\frac{c^4}{8\pi G}\frac{r_0^2}{(\ell^2+r_0^2)^2}=\epsilon(\ell),\qquad
\epsilon(0)=-\frac{c^4}{8\pi G r_0^2},\qquad
\epsilon(0)+p_\ell(0)=-\frac{c^4}{4\pi G r_0^2}<0.
$$

#### Exact local source for this geometry—and its pathology

In units $G=c=1$, write $\kappa=8\pi$. The Ellis metric is an exact solution of Einstein gravity coupled to a massless scalar with the kinetic sign reversed from the healthy scalar:

$$
S_{\rm Ellis}=\int d^4x\,\sqrt{-g}\left[\frac{R}{2\kappa}+\frac12g^{\mu\nu}\nabla_\mu\phi\,\nabla_\nu\phi\right],
\qquad
\phi(\ell)=\sqrt{\frac{2}{\kappa}}\arctan\!\left(\frac{\ell}{r_0}\right).
$$

With $r^2(\ell)=\ell^2+r_0^2$, this profile has $r^2\phi'=\sqrt{2/\kappa}r_0$ and solves $\Box \phi=0$. Its phantom stress tensor is $T_{\mu\nu}=-\partial_\mu\phi\partial_\nu\phi+\tfrac12g_{\mu\nu}(\nabla\phi)^2$, giving $T_{\hat a\hat b}=\operatorname{diag}(-A,-A,+A,+A)$ with $A=r_0^2/[\kappa(\ell^2+r_0^2)^2]$. This matches the required static source above; in particular, $T_{\mu\nu}k^\mu k^\nu=-\phi'^2=-2A$ for the radial null direction. The result makes the local geometry/source pair explicit; it does not make the source physically stable. The reversed kinetic sign gives an unbounded Hamiltonian, and this static solution does not describe accelerated mouths, a chronology loop, or an A.R.G.O. route. It also is **not** the canonical-sign scalar in the whitepaper's 5D signal action. A model using the Ellis throat must add and own this unstable source choice, or provide a different explicit stress tensor and solve the full field equations ([Ellis, 1973](https://doi.org/10.1063/1.1666161)).

#### One 4D comparison action for throat, signal, and light

To keep the local source and signal couplings in one set of equations, consider this **separate 4D toy action** in $G=c=1$ units, with $\kappa=8\pi$:

$$
\begin{aligned}
S_{\rm toy}=\int d^4x\,\sqrt{-g}\Big[&\frac{R}{2\kappa}+\frac12(\nabla\phi)^2
-\frac12(\nabla\Psi)^2-\frac12\mu^2\Psi^2-j_A\Psi\\
&-\frac14(1+g_{\Psi\gamma}\Psi)F_{\mu\nu}F^{\mu\nu}+\mathcal L_{\rm device}\Big].
\end{aligned}
$$

The field $\phi$ is the explicit phantom support scalar above; $\Psi$ is a healthy signal field; $j_A$ is a source current localized near the A.R.G.O.-side mouth; and $F_{\mu\nu}$ is the optical field. With $Z=1+g_{\Psi\gamma}\Psi>0$, variation gives

$$
\Box\phi=0,\qquad (\Box-\mu^2)\Psi=j_A+\frac{g_{\Psi\gamma}}{4}F_{\mu\nu}F^{\mu\nu},\qquad
\nabla_\mu(ZF^{\mu\nu})=J^\nu_{\rm device},
$$

and $G_{\mu\nu}=\kappa(T^{\phi}_{\mu\nu}+T^{\Psi}_{\mu\nu}+T^{\rm EM}_{\mu\nu}+T^{\rm device}_{\mu\nu})$. For total conservation, $j_A$ and $J^\nu_{\rm device}$ must arise from dynamical degrees of freedom in $\mathcal L_{\rm device}$; prescribed external currents are only a driven-field approximation. In the static background $\Psi=F_{\mu\nu}=j_A=0$, the Ellis $\phi(\ell)$ profile solves the local throat equations exactly. A nonzero $j_A$ can source a signal, and a varying $Z$ can exchange energy with optical modes; those fields must be solved on the **same** global metric, with their backreaction included.

This action is a consistent local bookkeeping model, not a time machine solution. Its static Ellis background does not contain the moving-mouth clock offset. Accelerating either mouth changes the geometry and generally disturbs $\phi$; the static scalar profile cannot simply be carried along unchanged. The action also has the ghost instability already identified. A complete candidate must solve the time-dependent Einstein–scalar equations, match both exterior regions to finite mouth world-tubes, derive a finite two-way transfer function, and find a stable completion or explicitly retain the ghost as the story's new law. The book's 5D brane action is a different alternative; do not add its field equations to this 4D action without deriving a dimensional reduction and matching prescription.

The radial null-energy condition is violated at the throat. Integrating the energy density over both ends of the static spatial slice, whose proper volume element is $dV=4\pi(\ell^2+r_0^2)d\ell$, gives

$$
E_{\rm slice}=\int_{-\infty}^{+\infty}\epsilon\,dV=-\frac{\pi c^4r_0}{2G}.
$$

At $r_0=5$ m, the throat density is $-1.93\times10^{41}\,\mathrm{J\,m^{-3}}$ and this slice integral is $-9.51\times10^{44}$ J, whose magnitude divided by $c^2$ is about 5.57 Jupiter masses. That ratio is a mass-equivalent of the integrated local source density, **not** the wormhole's ADM mass and not a practical energy budget. It is the bill for this particular analytic source profile; changing the geometry changes the bill. A phantom scalar has an unbounded-energy instability, and quantum energy inequalities constrain negative energy; no known field produces, stabilizes, or controls this macroscopic throat ([Ford & Roman, 1996](https://arxiv.org/abs/gr-qc/9510071)).

We can put a second, carefully scoped number beside that source bill. For a free, massless, minimally coupled **quantized** scalar in flat spacetime, the Lorentzian-sampled energy density measured by an inertial observer obeys

$$
\bar\rho(\tau_0)=\frac{\tau_0}{\pi}\int_{-\infty}^{+\infty}\frac{\langle T_{\mu\nu}u^\mu u^\nu\rangle}{\tau^2+\tau_0^2}\,d\tau\ge-\frac{3\hbar}{32\pi^2c^3\tau_0^4}.
$$

Following Ford and Roman's short-sampling use of this flat-space result, take $\tau_0=0.01r_0/c$ as a local diagnostic for the $r_0=5$ m throat. The sampling time is $1.67\times10^{-10}$ s and the bound is about $-4.80\times10^{-23}\,\mathrm{J\,m^{-3}}$. The static Ellis profile asks for $-1.93\times10^{41}\,\mathrm{J\,m^{-3}}$ at the throat, about $4.0\times10^{63}$ times that allowed magnitude. This is not a universal no-go theorem: the formula assumes a specific ordinary quantum field, the short-sampling curved-space approximation, and a locally flat region. The Ellis solution instead uses a wrong-sign **classical** scalar, outside the inequality's assumptions; that escape comes with the ghost's unbounded-energy instability. The comparison tells the story exactly what a replacement source must do: evade or modify the ordinary-field bound in a specified theory, while still supplying the required stress tensor and stability. The calculator reports this diagnostic and its assumptions, rather than labeling the number a universal quantum limit. ([Ford & Roman, 1996](https://doi.org/10.1103/PhysRevD.53.5496))

#### The clock offset still takes a long preparation history

The baseline table uses the zero-net-displacement velocity profile $v_B/c=\beta_{\max}\sin(2\pi u)$, $u=T/T_{\rm ext}$. It is subluminal and has a continuous tangent, but its acceleration is nonzero at both endpoints; joining it to a stationary mouth creates a finite acceleration step. It remains prescribed flat-exterior kinematics. Requiring the illustrative 6 BCE placeholder offset of $2030.9644$ Julian years plus the five-minute throat crossing gives:

| Peak mouth speed | Exterior preparation duration | Mouth $B$ proper time during preparation | Total mouth path | Peak excursion from start | Peak coordinate acceleration | Peak proper acceleration |
|---:|---:|---:|---:|---:|---:|---:|
| $0.80c$ | $10{,}834.7$ yr | $8{,}803.7$ yr | $5{,}518.1$ ly | $2{,}759.0$ ly | $0.00441\,\mathrm{m\,s^{-2}}$ | $0.00589\,\mathrm{m\,s^{-2}}$ |
| $0.99c$ | $5{,}882.6$ yr | $3{,}851.6$ yr | $3{,}707.5$ ly | $1{,}853.8$ ly | $0.0100\,\mathrm{m\,s^{-2}}$ | $0.196\,\mathrm{m\,s^{-2}}$ |

The proper-acceleration column is the acceleration felt by a rigid point mass comoving with the mouth, not the coordinate acceleration seen in the selected exterior frame. For this one-dimensional profile, $a_{\rm proper}=\gamma^3|dv/dT|$. The gap grows at $0.99c$: the coordinate peak is only $0.0100\,\mathrm{m\,s^{-2}}$, while the proper peak is about twenty times larger.

The clock solver also reports the following **specific** mechanical energy scales for the moving-mouth point-mass proxy:

| Peak speed | Peak Lorentz factor | Peak kinetic energy per kg $(\gamma_{\max}-1)c^2$ | Positive work per kg if braking energy is not recovered |
|---:|---:|---:|---:|
| $0.80c$ | $1.667$ | $5.99\times10^{16}\,\mathrm{J\,kg^{-1}}$ | $1.20\times10^{17}\,\mathrm{J\,kg^{-1}}$ |
| $0.99c$ | $7.089$ | $5.47\times10^{17}\,\mathrm{J\,kg^{-1}}$ | $1.09\times10^{18}\,\mathrm{J\,kg^{-1}}$ |

For an assumed inertial mass $M$, multiply the specific kinetic energy and work by $M$. In the zero-net-displacement sinusoidal profile, the mouth reaches its speed maximum twice; the positive-work figure sums both acceleration episodes and assumes the braking energy is discarded. Perfect regenerative braking could return that mechanical energy, leaving zero net kinetic-energy change over the full loop, but it still needs an energy store and power-transfer system. No mass is assigned to the mouth: a wormhole's effective inertia includes its supporting stress-energy and gravitational field, which this prescribed-trajectory model does not calculate. The numbers are therefore point-mass lower-level bookkeeping, not a propulsion budget or a mass estimate.

#### Endpoint-acceleration sensitivity

The endpoint force step can be removed with a $C^2$ worldline profile. For normalized exterior time $u=T/T_{\rm ext}$, use

$$
\beta_{C^2}(u)=\frac{D}{T_{\rm ext}}30u^2(1-u)^2+\beta_{\max}\sin^3(2\pi u),
$$

with position

$$
x_{C^2}(u)=D(10u^3-15u^4+6u^5)+\frac{\beta_{\max}T_{\rm ext}}{2\pi}\left[\frac23-\cos(2\pi u)+\frac13\cos^3(2\pi u)\right].
$$

Both velocity and acceleration vanish at the stationary endpoints, including when the mouths have a nonzero endpoint displacement $D$. For the zero-displacement Bethlehem scale and $\beta_{\max}=0.8$, the new `--profile c2` option changes the solved trajectory as follows:

| Profile | Exterior duration | Moving-mouth proper time | Total path | Peak coordinate acceleration | Peak proper acceleration | Peak kinetic energy per kg |
|---|---:|---:|---:|---:|---:|---:|
| $\sin(2\pi u)$ baseline | $10{,}834.7$ yr | $8{,}803.7$ yr | $5{,}518.1$ ly | $0.00441\,\mathrm{m\,s^{-2}}$ | $0.00589\,\mathrm{m\,s^{-2}}$ | $5.99\times10^{16}\,\mathrm{J\,kg^{-1}}$ |
| $\sin^3(2\pi u)$, zero endpoint acceleration | $17{,}443.8$ yr | $15{,}412.8$ yr | $5{,}922.7$ ly | $0.00316\,\mathrm{m\,s^{-2}}$ | $0.00602\,\mathrm{m\,s^{-2}}$ | $5.99\times10^{16}\,\mathrm{J\,kg^{-1}}$ |

The endpoint-smooth profile lowers the coordinate-acceleration peak, while the proper-acceleration peak stays similar and the required exterior history grows by about 61%. At fixed $\beta_{\max}$, both profiles have the same peak Lorentz factor and specific kinetic energy; the C2 version does not remove the relativistic energy burden. This comparison shows that the clock offset is profile-dependent, and the baseline's endpoint acceleration step is not needed to obtain it. It still assumes a prescribed point-mass history and says nothing about how a wormhole mouth is physically accelerated.

These results are computed with the [reproducible hull-throat calculator](../scripts/estimate_hull_wormhole_transit.py), which calls the [mouth-clock integrator](../scripts/estimate_smooth_wormhole_clock_offset.py). To reproduce the C2 row, run `python scripts/estimate_smooth_wormhole_clock_offset.py --lookback-years 2030.9644469956033 --beta-max 0.8 --profile c2 --csv /tmp/argo-c2.csv`. They characterize these selected profiles, not every possible time machine. Increasing peak speed toward $c$ reduces the required exterior duration slowly while rapidly raising Lorentz factor, proper acceleration, specific kinetic energy, radiation exposure, and control difficulty.

This exposes the central mission mismatch. If A.R.G.O. itself is mouth $B$ and its crew ride through the whole clock-offset-generating excursion, the crew experience thousands of years before the final five-minute crossing. To keep the crew's *entire* journey to minutes, the offset must already exist when they board—perhaps the mouths were installed by an uncrewed precursor—or a new, rapidly controllable source must create the offset without that long mouth history. The first moves the engineering burden into the precursor and requires the past mouth to have remained open for millennia; the second is new physics and has not been derived here.

For the target event, mouth $A$ cannot simply be a fixed Galactic coordinate. It must be placed on the historical Earth/site world-tube, then the exiting hull must clear the ground, atmosphere, and all hazards before reaching the sighting point. The zero-displacement histories in the table return $B$ to its initial inertial coordinate; they do not track Earth's Solar-System or Galactic motion and do not solve an Earth intercept. The 6 BCE date and 17 October marker are numerical placeholders, not an identification of the Star's date. After exit, propagate the hull and its optical emission to a specific witness event; if that observer can later affect the entry event, the complete path contains a chronology loop and requires a global consistency rule.

This candidate gives a continuous material-worldline **conditional on** a regular spacetime realizing the prescribed throat identification and moving-mouth clock map. The calculations have not joined the static throat to the accelerated mouth histories in one solved metric, so they do not yet establish that such a spacetime exists. They also do **not** provide a physically sourced, stable, Earth-targeted, collision-cleared or crew-minute drive. Those gaps are explicit design tests, rather than permission to treat the time offset as a jump.

The calculator below varies the target epoch, mouth speed, throat size, and local crossing time. Its clock and route graphs keep the two very different journeys visible: the multi-millennial mouth history that creates the offset, and A.R.G.O.'s finite five-minute passage. The exact numeric model is reproducible with the [hull-throat calculator](../scripts/estimate_hull_wormhole_transit.py).

<iframe src="./_static/hull-throat-transit.html" title="Interactive conditional A.R.G.O. hull transit, tidal screen, static mouth junction, and quantum-energy source audit" loading="lazy" width="100%" height="3400" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

(stationary-ship-optical-channel)=
## 3.1 A stationary-ship optical channel: a conditional worked geometry

The simplest candidate that respects the stationary-hull premise is not a saucer following a pastward route. It is a stationary A.R.G.O. beside mouth $B$, sending a light signal through a time-shifted wormhole to mouth $A$. Photons leave $A$ at a selected earlier Earth event and travel through ordinary space to a witness. The ship's material worldline remains at home. In this model, “A.R.G.O. is sighted” means that a deliberately emitted optical pattern is seen; it does not mean that an opaque hull or crew appears at the witness.

The route is a connected sequence of physical curves:

$$
S\longrightarrow E_B\longrightarrow X_A\longrightarrow W,
$$

where $S$ is a present emission event aboard A.R.G.O., $E_B$ is the mouth-$B$ entry event, $X_A$ is the mouth-$A$ exit event, and $W$ is the witness's photon-reception event. The first leg can be a local null ray from a projector to the mouth, the throat segment is a finite null path in the wormhole geometry, and the last leg is a future-directed null ray to the witness. Every segment is integrated in the same spacetime atlas, with the event and wave-vector matched across both mouths. A date slider or a replacement of $E_B$ by $X_A$ without a throat path fails the continuity requirement.

In geometric optics, photons on each smooth vacuum segment follow null geodesics,

$$
g_{\mu\nu}k^\mu k^\nu=0,\qquad k^\nu\nabla_\nu k^\mu=0,
$$

and the underlying electromagnetic field obeys Maxwell's equations on the selected metric,

$$
\nabla_\mu F^{\mu\nu}=\mu_0J^\nu,\qquad \nabla_{[\alpha}F_{\beta\gamma]}=0.
$$

These equations specify how to propagate a field *after a metric and boundary conditions are supplied*. They do not create a traversable throat. The exit event and the frequency, phase, direction, and intensity of the emerging light must follow from the finite-throat solution and its matching map, rather than be reset by hand.

### A computed transfer kernel for an ideal throat mode

Before solving a four-dimensional, self-gravitating wormhole, we can solve a smaller wave-propagation problem exactly. Treat one information-bearing mode in the throat as a right-moving envelope $a(T,s)$ on a one-dimensional interval $0\le s\le\ell$, with no reflection or dispersion:

$$
\left(\partial_s+\frac{1}{v_g}\partial_T\right)a(T,s)=0,
\qquad a(T,0)=a_B(T).
$$

Here $v_g$ is the mode's group speed in the throat's local static frame, and $\ell$ is its proper path length in this idealized channel. The characteristics are $T-s/v_g=\mathrm{constant}$, so the solution is

$$
a(T,\ell)=a_B\!\left(T-\tau_{\rm th}\right),\qquad \tau_{\rm th}=\frac{\ell}{v_g}.
$$

This is a continuous, forward-propagating signal with a finite transit time. It derives the throat's impulse response for this one mode: $h_{\rm th}(t)=\delta(t-\tau_{\rm th})$. It does **not** derive a wormhole metric, create the throat, or show that the mode can be coupled into and out of one. Its value is as a benchmark that a larger field solver must reproduce in the nondispersive, reflection-free limit.

Now add the ideal moving-mouth matching rule already used in the clock calculation. Define the exterior entry and exit dates by

$$
T_{\rm out}=T_{\rm in}-\Delta_{\rm clock}+\tau_{\rm th}.
$$

For this translation-only benchmark, assume equal-rate endpoint clocks and normalize both traveling-mode envelopes to the same local energy flux. A passive throat with power transmission $\eta\le1$ then gives the input-output relation

$$
a_A(T_{\rm out})=\sqrt{\eta}\,a_B(T_{\rm in}),\qquad
G(T_{\rm out},T_{\rm in})=\sqrt{\eta}\,\delta\!\left(T_{\rm out}-T_{\rm in}+\Delta_{\rm clock}-\tau_{\rm th}\right).
$$

For a realistic bandwidth-limited packet or a dispersive throat, the ideal delta response broadens into the solved impulse response $h_{\rm th}$, convolved with the mouth map. A constant $\Delta_{\rm clock}$ shifts the whole signal in exterior time. It does not compress it, reverse its order, or magnify the target's time. In the equal-clock model,

$$
\frac{dT_{\rm out}}{dT_{\rm in}}=1.
$$

For the illustrative Phoenix pilot-account timing (29.5962 years of required mouth offset, $\beta_{\max}=0.8$, zero endpoint displacement), the [smooth kinematic solver](../scripts/estimate_smooth_wormhole_clock_offset.py) finds a 157.888-year mouth history, 128.292 years of proper time on the moving mouth, 80.412 light-years of total path, and peak coordinate acceleration $0.302\,\mathrm{m\,s^{-2}}$. Those numbers determine a candidate clock map only. The ideal-mode kernel above can carry one pulse through a stipulated throat at any finite $\tau_{\rm th}$; the book has not solved the throat metric, mode speed, dispersion, matching, or source that would realize it. A 5,000-year scene scan in five minutes still demands a non-unit map slope of $5.26\times10^8$, which this computed kernel does not provide.

#### What a changing clock map does to a waveform

Suppose a proposed, smooth, order-preserving channel maps entry time $t$ to exit time $F(t)$, with $F'(t)>0$. If the channel preserves the signal phase at corresponding events, then

$$
\Phi_{\rm out}(F(t))=\Phi_{\rm in}(t),\qquad
\nu_{\rm out}(F(t))=\frac{\nu_{\rm in}(t)}{F'(t)},\qquad
\Delta t_{\rm out}\simeq F'(t)\,\Delta t_{\rm in}.
$$

Thus a large time stretch lowers the carrier frequency and lengthens every pulse; it does not create extra information. If a stationary background provides a conserved Killing energy, let $\mathcal P_{\rm in/out}$ denote power measured in that common energy normalization. With no work exchanged with the channel supports, conservation then requires $\mathcal P_{\rm out}(F(t))F'(t)=\eta\mathcal P_{\rm in}(t)$, with $\eta\le1$. These are not generally the powers read by local detectors: their relation to Killing power includes the endpoint lapse and gravitational redshift. In a time-dependent throat there may be no global conserved energy at all; the integrated local stress-energy flux and work on moving mouths, fields, and geometry must then be calculated from the coupled solution. A changing carrier frequency is not an energy source or sink by itself. This is the waveform-level version of the earlier energy ledger.

For $F'=R=5.2596\times10^8$, mapping a 300-second input interval onto 5,000 years stretches that entire waveform across 5,000 years at the exit. A ten-second visible flash at the exit would have to occupy only $10/R\simeq19.0$ ns at the input, while the rest of the five-minute input maps to other historical dates. Under direct phase following, a 550 nm output carrier requires an input carrier $R c/(550\,\mathrm{nm})\simeq2.87\times10^{23}$ Hz, or about 1.19 GeV per quantum. The channel must explain how that energy is reduced at the exit and where the difference goes. These are conditional consequences of the assumed map, not capabilities supplied by a moving-mouth wormhole.

The crew's return view is a separate transfer problem. To compress a 5,000-year record into 300 seconds, the return map needs the inverse slope $1/R$ over the selected interval; phase following then raises frequencies by $R$. Recovering a legible view also requires the full scene payload to arrive within that local bandwidth and noise budget. A one-way clock offset does none of this, and a time-scaled optical carrier is not automatically a complete video or a human experience. The outbound sighting, return data, and subjective presentation must be solved as distinct channels, with one shared energy and state-consistency ledger.

The book also asks for the remote scene to run **backward** as A.R.G.O.'s clock moves forward. That is a different map from the order-preserving stretch above. In a scalar delay description,

$$
T_{\rm out}=F(T_{\rm in})=T_{\rm in}-\Delta(T_{\rm in})+\tau_{\rm th},\qquad F'=1-\dot\Delta.
$$

A forward scan at rate $F'=R$ requires $\dot\Delta=1-R$: the past offset must shrink by about 5,000 years during a five-minute control interval. A reverse scan at $F'=-R$ instead requires $\dot\Delta=1+R$: the offset must grow by about 5,000 years over those same five minutes. Both are continuous schedules on paper, but neither follows from the standard moving-mouth clock lag, which supplies an almost constant offset after the mouths stop moving. The negative-slope case also cannot be realized by the one-way, retarded transport equation above: it reverses arrival order. It would require a globally solved chronology-violating boundary problem—potentially with multiple path/winding contributions and state-consistent feedback—not a negative sign inserted into a plotting function. The visualizer may display either requested schedule, but only a derived global Green function can tell us whether it is a signal history.

This benchmark makes the next derivation unambiguous: solve the wave equation on one explicit throat metric, compute its retarded boundary-to-boundary Green function and mode conversion, match its null/timelike mouth world-tubes, then compare the resulting kernel with the ideal delayed delta above. Any past-arriving support must come from the global mouth identification in a chronology-violating geometry, not from changing the local wave equation's propagation direction or assigning an advanced response by hand.

### Smooth mouth-clock calculation

For a reproducible scale estimate, prescribe a flat exterior, a stationary mouth $A$, and a moving mouth $B$ with a smooth one-dimensional history. Let $D$ be the moving mouth's net endpoint displacement in light-years, excluding its small initial separation $d_0$, and set $u=T/\mathcal T$. Compare the mouth clocks through the ideal equal-clock throat map; because $B$ accumulates less proper time, an $B\to A$ signal can exit at an earlier event on $A$'s history. This is the orientation needed for the proposed A.R.G.O.-to-past signal.

Use light-years for distance and Julian years for time, so $c=1\,\mathrm{ly\,yr^{-1}}$ in the kinematic equations. Then

$$
\frac{v_B(T)}{c}=\frac{D}{\mathcal T}6u(1-u)+\beta_{\max}\sin(2\pi u),\qquad
x_B(T)=D(3u^2-2u^3)+\frac{\beta_{\max}\mathcal T}{2\pi}\left[1-\cos(2\pi u)\right],\quad 0\le u\le1.
$$

Here $x_B$ is the moving mouth's displacement from its initial position; the actual separation from $A$ is $d_0+x_B$, with $d_0>0$ so the mouths never overlap. The position and velocity are continuous; $B$ starts and ends at rest, and its net displacement is $D$. Its proper time is calculated, not assigned:

$$
\tau_B(\mathcal T)=\int_0^{\mathcal T}\sqrt{1-\left[\frac{D}{\mathcal T}6u(1-u)+\beta_{\max}\sin(2\pi u)\right]^2}\,dT,
\qquad
\Delta_{\rm clock}=\mathcal T-\tau_B(\mathcal T).
$$

In the short-throat, equal-clock limit, a signal entering the lagging mouth $B$ at the final exterior time $T=\mathcal T$ is matched to the event on stationary mouth $A$ whose clock has the same reading. Thus $T_A(X_A)\approx\mathcal T-\Delta_{\rm clock}$. This is the endpoint map that makes the signal emerge in the past. A real finite throat must replace this approximation with its solved null transfer map, including throat propagation time, gravitational redshift, and wave-vector matching; “short compared with 2,000 years” does not mean zero duration or permit a jump.

### Past offset is not reversed order

The endpoint equation above compares one chosen emission event with one exit event. To see what happens to a *sequence* of emissions, label an event at the moving mouth by its proper-clock reading $s=\tau_B$ and the matched event at the stationary mouth by $T_A=F(s)$. For the ideal equal-clock identification, $F(s)=s+C$, where $C$ is the constant clock offset (and any fixed throat transit term). Therefore

$$
\frac{dT_A}{ds}=F'(s)=1.
$$

More generally, if the solved throat transfer adds a smooth delay or redshift-dependent term $h(s)$, then $F(s)=s+C+h(s)$ and $F'(s)=1+h'(s)$. Its sign must be computed from the actual transfer solution; it cannot be selected by drawing the curve. The equal-clock toy model has positive slope: later A.R.G.O. emissions emerge earlier than the corresponding unshifted Earth date, but they still emerge in the same order. A large constant past offset changes *which era* the light reaches, not the order in which the photons arrive there.

#### Keep the Lorentz factor and signal direction straight

In the shared exterior inertial time $T$, the moving home mouth B accumulates proper time $ds_B=dT/\gamma$, while the stationary target mouth A accumulates $d\tau_A=dT$. This can make a map written in exterior-coordinate time appear to have a Lorentz-factor slope, but it does not mean that a pastward signal transfers $\gamma$ years of target proper time for each second on A.R.G.O.'s clock. With the equal-clock identification, a B-to-A signal maps $s_B$ to $\tau_A=s_B+C$, so $d\tau_A/ds_B=1$. The reverse A-to-B map has the Lorentz-factor coordinate stretch in the moving-mouth chart but exits on the future side. The pastward crossing starts at the lagging mouth; parameterized by that mouth's proper time, the standard map has unit slope.

Consequently the 5,000-year/five-minute scan cannot be obtained by setting $\gamma=5.26\times10^8$ in the standard moving-mouth formula. That choice describes a 5,000-year exterior-coordinate interval along a coasting mouth whose own clock advances five minutes; the *pastward throat map* still carries five minutes of mouth proper time into five minutes of target-mouth proper time. A fixed offset can put that interval in an ancient era but cannot widen it. To scan 5,000 years of target proper time in five minutes, a dynamic throat map must provide $F'(s)=R\approx5.26\times10^8$, or equivalently $h'(s)=R-1$ in the toy delay law above. Deriving such a changing delay from a finite metric, field equations, and stress-energy is the unresolved drive problem.

For example, choose a 5,000-year scan that begins 6,000 years before the present and ends 1,000 years before it. If the crew's five-minute clock runs forward, the ordinary offset map is $T_X(s)=T_{\rm now}-6{,}000\,\mathrm{yr}+s$: it samples five minutes of the ancient target's proper time. The requested scan would instead be $T_X^{\rm scan}(s)=T_{\rm now}-6{,}000\,\mathrm{yr}+Rs$, covering 5,000 years of target proper time. The two maps share the same past epoch at $s=0$; only the second has the required $R$-fold time magnification.

This result is narrower than a theorem about every chronology-violating spacetime. A closed timelike curve permits a continuous path back to an earlier event, but that fact alone does not specify the mapping from the stationary crew's clock to a sequence of observations. For this wormhole channel, the requested “stars move backward” or reverse-ordered mind-journey requires a derived transfer function with $dq/d\tau_B<0$, plus a physical account of what the crew receives and how it becomes experience. The present equal-clock model does not supply either. A renderer may let readers explore an explicitly labeled imagined reverse sequence, but it must not present that sequence as the output of this calculation.

For children: in this story's equations, a special doorway could let each flash come out in an older chapter of the calendar. But the flashes still take turns in the order they were sent. To make the stars seem to run backward, we would need a new rule for how the doorway carries the whole movie—not just a doorway that opens onto an earlier page.

### Three different timing maps in the A.R.G.O. mission

The mission contains three timing questions, and a solution to one does not solve the other two. Use distinct maps:

1. **Chronal viewpoint map** $q(\tau_A)$: which remote event the crew experiences as A.R.G.O.'s proper time $\tau_A$ advances. For a scan spanning $\Delta q$ in $T_A$, its mean magnitude is $R_q=|\Delta q|/T_A$. A five-minute scan across 5,000 years has $R_q\approx5.26\times10^8$ remote seconds per crew second. The equal-clock wormhole toy map has unit slope and therefore does not meet this requirement.
2. **Past-emission map** $F(s)$: which target-mouth event is matched to each signal entry event $s$ at the A.R.G.O.-side mouth. A constant offset can place one pulse in an earlier era; the derivative $F'(s)$ determines how a pulse train's order and duration map. For the standard equal-clock construction, $F'(s)=1$. A fast scan or reversed sequence needs a derived, smooth transfer law, not merely a large constant clock offset.
3. **Witness null map** $W(X)$: the ordinary future-directed light ray from an emission event $X$ to a witness reception event $W$. In flat space $t_W=t_X+D_{XW}/c$. Its direction, spectrum, flux, and arrival time must be solved from Maxwell propagation and the observer's worldline; this leg is not the chronal channel.

The chronology loop is a fourth, global condition. Let $S$ be a later control event on A.R.G.O.'s world-tube, $X$ the past emission event, and $T_{\rm ret}$ the elapsed time for a specified future-directed return influence from $X$ to reach the relevant entry world-tube. A closed causal loop requires that this return curve intersect the entry-mouth world-tube no later than the original entry event. A strictly earlier intersection can be followed by a finite future-directed wait along that world-tube; exact closure requires the same event plus matched field state and tangent. A scalar timing margin $M=\Delta_{\rm past}-T_{\rm ret}$ is only a preliminary screen: positive $M$ is insufficient if the propagated return curve misses the moving mouth or fails field-state matching.

This decomposition changes the interpretation of the UFO premise. A visible flash at $X$ can make witnesses see a light, but it does not put the saucer or crew at $X$. To claim that A.R.G.O. itself is the sighting requires a local interaction model at $X$ that produces the reported apparent source—distributed emitters for multiple lights, and matter or a specified scattering mechanism for an opaque silhouette. To claim the crew saw the same witness scene requires a return information path as well. The current candidate specifies no completed metric that simultaneously solves $q$, $F$, $W$, and the closed-loop boundary conditions. Those are coupled outputs of the same field solution, not four adjustable sliders.

| Required output | Boundary data | Must be derived | Current status |
|---|---|---|---|
| Crew's remote view $q(\tau_A)$ | A.R.G.O. proper-time interval and target-event sequence | Continuous transfer kernel, bandwidth, noise, local decoding | Prescribed as a story map; not produced by the equal-clock wormhole |
| Historical emission $X$ | Desired witness date, location, and apparent track | Mouth matching, finite throat transit, field-to-emitter coupling | Conditional endpoint estimates only |
| Witness reception $W$ | Observer world-tube and measured report | Null propagation, spectrum, flux, atmosphere, occultation | Ordinary-light leg; requires mission-specific reconstruction |
| Chronology closure | Entry event/world-tube and initial field state | Full return path, event intersection, state/tangent match, fixed point | Not solved by a positive scalar margin alone |

The next mathematical step is therefore a single boundary-value solve: choose the field equations and spacetime metric, provide A.R.G.O.'s world-tube and a bounded witness ensemble, then solve for one regular field history satisfying all four outputs. If no solution exists for a chosen parameter set, reject that set rather than independently retuning the clock maps. If several solutions exist, report them as distinct histories with predicted observable differences.

#### Earth interception is a boundary-value problem

A date match is not an Earth intercept. In a selected spacetime model, define the historical Earth-site world-tube from Earth's center worldline, its orientation, and the site's local east-north-up position. Let $X$ be the target-side emission event, $S$ the present control event at mouth $B$, $W_i$ witness $i$'s worldline, and $\theta$ the unknown mouth, throat, source, and control parameters. Solve the following residuals together:

$$
\begin{aligned}
\mathbf r_{\oplus}(X)&=\mathbf x_X-\mathbf x_{\oplus}(t_X)-\mathbf R_{\rm ENU\to chart}(t_X)\,\mathbf r_{\rm site},\\
r_{\rm th}^{\mu}(\theta)&=\mathcal I_{\rm th}^{\mu}[\Gamma_B(\theta);g_{\mu\nu}]-X^{\mu},\\
r_{W_i}(X,W_i)&=\sigma_g(X,W_i)=0,\qquad W_i\in\mathcal W_i,\\
r_{\rm loop}^{\mu}(X,S)&=P_{\rm return}^{\mu}(X)-S^{\mu}=0.
\end{aligned}
$$

Here $\mathbf r_{\oplus}$ is evaluated in the declared local chart after transforming the historical site position from its Earth-fixed frame; $\mathbf R_{\rm ENU\to chart}$ is the date-dependent orientation transform and $\mathbf r_{\rm site}$ includes altitude. $\mathcal I_{\rm th}$ is the finite-throat transfer map applied to the entry-mouth world-tube, not the ideal zero-duration clock-offset formula. $\sigma_g$ is Synge's world function, so its null condition is imposed only after the future-directed photon geodesic is verified to intersect the witness world-tube inside the allowed report window $\mathcal W_i$. $P_{\rm return}$ is the endpoint of an explicitly integrated future-directed return curve; it must intersect the actual entry-mouth world-tube at $S$, not merely arrive within a scalar time margin.

For a physical hull, add exit position and four-velocity matching, the full finite hull support, and clearance from Earth, terrain, atmosphere, the mouths, and every covered hazard world-tube. For the stationary-hull signal mission, replace hull matching with nonzero field/source overlap at $X$ and solve the local optical-emission and energy-momentum equations there. Both branches still require the same chronology-consistency condition for any closed causal loop. The Earth-site residual and witness residual should be weighted by their stated covariance; unknown ancient Earth orientation, site, epoch, and witness location remain nuisance ranges rather than values tuned to force a match.

A solver should publish the unscaled residual vector, its covariance-weighted norm, numerical integration error, and minimum clearance, along with the metric and boundary data. It may claim an intercept only when the residuals converge within declared tolerances and the continuous curves pass the causal and hazard checks. With the present inputs, the target mouth is not integrated onto a specified historical site world-tube and $\mathcal I_{\rm th}$ is not derived from a solved metric; the intercept is therefore **undetermined**, not successful. This is the next required navigation calculation.

#### Phoenix pilot-account calibration: same input, different requirements

Use the calculator's default comparison as a numerical stress test, not as a reconstruction: take the nominal 8:15 p.m. Phoenix pilot-account time on 13 March 1997, a later A.R.G.O. control event on 18 October 2026, a 10 km assumed emitter-to-witness range, zero throat-transit time, and the smooth twin-mouth profile with $\beta_{\max}=0.8$. Ordinary light covers 10 km in $33.36\,\mu$s, so the target emission must be that much earlier than the witness event. The required idealized mouth-clock offset is 29.5962 years.

For this specific sinusoidal mouth-history family, the offset requires 157.888 exterior years, 128.292 years on the moving mouth's clock, a maximum excursion of 40.206 light-years, and a total path length of 80.412 light-years. These large distances arise because the proper-time lag is only the accumulated difference between two clocks: the mouth must make a long relativistic excursion and return. The result is kinematic scale bookkeeping in a flat exterior, not a wormhole construction, a Phoenix trajectory, or a feasible propulsion estimate.
The zero-endpoint version of that path does not keep pace with Earth. The route solver has an opt-in `--earth-worldline` anchor: it queries geometric Earth-center relative-to-Sun states from JPL Horizons/DE441 and adds the documented local constant-velocity/constant-acceleration approximation for the Sun's Galactic motion ([Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html)). Keep two frame quantities separate. The roughly 0.0239635 light-year endpoint chord is in the chosen ICRF/local Galactic approximation. For geocenter endpoints, the separation in the target geocenter's instantaneous rest frame is about 0.0029666 light-years, and the control geocenter moves at about $1.92\times10^{-4}c$ in that frame. The solver imposes those transformed endpoint conditions on a C2 planar mouth curve. Its nominal history takes 254.260 years of frame coordinate time, produces the required 29.596167-year mouth-clock lag, and reaches a sampled peak speed of $0.799944c$ for $\beta_{max}=0.8$. **The zero-offset example remains rejected: both endpoints are at Earth's geocenter, inside Earth.**

For surface endpoints, pass target and control hull-center geodetic coordinates as `--target-site-lon-lat-alt LON_E_DEG LAT_DEG ALT_KM` and `--control-site-lon-lat-alt ...`. Horizons supplies endpoint ICRF positions and velocities using its Earth-orientation model, including site rotation; the route is fit to the transformed site-to-site event separation and terminal site velocity. A same-coordinate Phoenix city-center proxy at both dates ($-112.074^\circ$, $33.4484^\circ$, assumed hull-center altitude $0.400$ km) gives 0.00298276 light-years in the target-site rest frame and terminal speed $1.92633\times10^{-4}c$. The exterior return is now screened against a rotating WGS84 ellipsoid using daily DE441 states plus denser samples near the two endpoints (12,180 samples total). Between samples, the code minimizes the endpoint chord in scaled ellipsoid coordinates and subtracts a path-curvature allowance $A_{\rm rel}\Delta\tau^2/8$ and an Earth-axis orientation allowance $a\Delta\theta$. With declared bounds $A_{\rm rel}=0.0202252\,\mathrm{m\,s^{-2}}$ and interior axis-rate allowance $10^{-8}\,\mathrm{rad\,s^{-1}}$, the smallest sampled clearance is 395.467 m and the conditional continuous lower bound is 394.466 m. The exact geodetic endpoints use 396.234 m clearance (400 m hull-center altitude minus the 3.766 m hull radius); a neighboring ephemeris sample differs by less than a metre because the event-time labels and ephemeris tags have finite precision. The [machine-readable screen report](_static/phoenix-lights-earth-clearance-screen.json) records the interval diagnostics. This is a **conditional screen of the material exterior return against the ideal Earth ellipsoid**, not proof that the full A.R.G.O. mission is safe or physically realizable. It excludes terrain, structures, atmosphere, Moon, satellites, other planets, the throat and its field support, the earlier mouth history, and ephemeris/model uncertainty. The site proxy is not the actual witness location, terrain elevation, or A.R.G.O. base. The chart labels are target-event-rest-frame labels, not independent global UTC predictions. The 22,756 km topocentric-plus-emitter figure is an uncertainty bound, not an applied Phoenix witness offset.

For each interval, let $\mathbf r_i$ and $\mathbf r_{i+1}$ be the sampled hull-center positions relative to Earth's center in the target-site rest frame, and let $\hat{\mathbf n}_i$ be the interpolated spin axis at the interval midpoint. Scale positions into unit-ellipsoid coordinates with

$$
L_{\hat n}(\mathbf r)=\frac{\mathbf r}{a}+\hat{\mathbf n}(\hat{\mathbf n}\cdot\mathbf r)\left(\frac1b-\frac1a\right),\qquad
d_i=\min_{0\le s\le1}\left\|(1-s)L_{\hat n_i}(\mathbf r_i)+sL_{\hat n_i}(\mathbf r_{i+1})\right\|.
$$

The reported interval lower bound is

$$
C_i=b(d_i-1)-R_H-\frac{A_{\rm rel}\Delta\tau_i^2}{8}-a(\Omega_{\rm end}+\Omega_{\rm allowance})\Delta\tau_i.
$$

Here $a$ and $b$ are the WGS84 equatorial and polar radii, $R_H=3.766$ m is the spherical hull envelope, $A_{\rm rel}$ bounds relative hull/Earth-center acceleration, and $(\Omega_{\rm end}+\Omega_{\rm allowance})\Delta\tau_i$ bounds the spin-axis angle change used for the final ellipsoid-motion term. A positive minimum over all intervals is a clearance certificate **within those declared bounds and this flat-exterior route model**. It does not cover terrain, other hazards, the throat, or errors in the Galactic translation.

Now ask for a separate 5,000-year remote-view scan in five minutes aboard A.R.G.O. The required mean viewpoint-map rate is $5.2596\times10^8$ remote seconds per crew second. The standard equal-clock throat identification maps five crew minutes to five minutes at the target mouth—$9.5064\times10^{-6}$ years—not to 5,000 years. Therefore the computed mouth history meets only the single-event date offset; it misses the scan-rate requirement by a factor of $5.2596\times10^8$. A non-unit, time-varying map could be postulated, but it must be derived from the same finite throat metric and source, with its redshift, bandwidth, stress-energy, and stability calculated. It cannot be added to the clock-offset result as an independent convenience.

#### A known clock effect is a useful control experiment

General relativity already allows two clocks to accumulate very different times. That is a useful comparison for “Zoom,” but it does not provide the requested trip to an earlier sighting. Outside a nonrotating, spherical mass, a clock held at fixed Schwarzschild radius $r$ obeys

$$
ds^2=-\left(1-\frac{r_s}{r}\right)c^2dt^2+\left(1-\frac{r_s}{r}\right)^{-1}dr^2+r^2d\Omega^2,
\qquad
\frac{d\tau}{dt}=\sqrt{1-\frac{r_s}{r}},\qquad r_s=\frac{2GM}{c^2}.
$$

To make 5,000 years of distant Schwarzschild time correspond to five minutes on a stationary local clock requires $dt/d\tau=5.2596\times10^8$. The lapse must therefore be $d\tau/dt=1.9013\times10^{-9}$, placing the observer at

$$
\frac{r-r_s}{r_s}=\frac{1}{(5.2596\times10^8)^2-1}\simeq3.615\times10^{-18}.
$$

For scale, a $10^9M_\odot$ Schwarzschild black hole would put that stationary observer only about 11.2 km of **proper radial distance** above the horizon. Holding station there requires proper acceleration $a=GM/(r^2\sqrt{1-r_s/r})\simeq8.0\times10^{12}\,\mathrm{m\,s^{-2}}$—about $8.2\times10^{11}$ Earth gravities. These are calculated idealized values; rotation, accretion, radiation, and a real spacecraft are omitted. The clock relation follows the Schwarzschild metric ([MIT 8.962 general-relativity lecture notes, §6.2.2](https://web.mit.edu/8.962/www/lecnotes/8_962TA-lec-all.pdf)).

This extreme setup compresses **future** distant time into a short local duration: $dt/d\tau>0$ throughout. It also blueshifts incoming photons by the same factor $R$. A 550 nm photon from a stationary distant source would arrive with wavelength about $1.05\times10^{-15}$ m and energy about 1.19 GeV, not as visible light. A usable image would require gamma-ray detection, scene reconstruction, and a way to handle the deposited energy; the clock-rate map alone does not preserve a view. This shift still does not reverse the order of events, let the observer choose an arbitrary past scene, or put the hull at an earlier Earth event. A freely falling observer also cannot hover at the required radius; the calculation assumes continuous support. Gravitational redshift is therefore a useful baseline for clock-rate engineering, while A.R.G.O.'s historical appearance still requires a global chronology-changing geometry and a continuous hull route. The two effects must not be conflated.

**Correction to the earlier transverse-offset screen:** holding a 10- or 100-light-year perpendicular offset fixed placed the two mouths that far apart at the beginning and reunion. That contradicts the near-reunion initial condition of this smooth twin-mouth example, so those offset results are withdrawn. The calculator uses a sideways *excursion* that returns to zero at both endpoints. Set $u=T/\mathcal T$ and let $b$ be its peak transverse amplitude. For the sine baseline,

$$
y_{A,\sin}(T)=b\sin^2(\pi u),\qquad \beta_{y,\sin}=\frac{1}{c}\frac{dy_A}{dT}=\frac{\pi b}{\mathcal T}\sin(2\pi u).
$$

For a C2 history, use

$$
y_{A,C2}(T)=b\sin^4(\pi u),\qquad \beta_{y,C2}=\frac{4\pi b}{\mathcal T}\sin^3(\pi u)\cos(\pi u).
$$

Both choices return the mouths to zero transverse displacement with zero transverse velocity. Only the C2 choice also makes transverse acceleration vanish at synchronization and reunion; the sine-squared excursion has nonzero endpoint acceleration. Combine the selected transverse profile with its matching $x$-velocity profile, require $\beta_x^2+\beta_y^2<1$ everywhere, and recompute

$$
\tau_A=\mathcal T\int_0^1\sqrt{1-\beta_x(u)^2-\beta_y(u)^2}\,du,\qquad \Delta_{\rm clock}=\mathcal T-\tau_A.
$$

Only after solving this clock integral for the requested offset does the calculator solve the return-light interception against that same planar mouth worldline.

For the earlier sine-profile baseline with $b=10$ light-years and the same 29.5962-year clock lag, the re-solved history lasts 144.572 exterior years; the moving mouth's proper time is 114.976 years, its peak speed is $0.829c$, its maximum radius from the starting site is 38.149 light-years, and its path length is 76.298 light-years. A null signal from the target-mouth exit intersects this moving mouth after 7.882 years, leaving 21.714 years before the control event. At $b=100$ light-years, the sine-profile search finds no subluminal duration producing the requested 29.5962-year lag; its smallest sampled lag is 182.503 years. This is a numerical result for the specified smooth profile, not a theorem excluding other trajectories. Neither excursion is measured Phoenix geometry. The null return is only a **causal reachability** screen. A new companion calculation now also constructs a quintic exterior return curve from the stationary target mouth to the moving entry mouth at the original control event. It matches endpoint positions, velocities, and accelerations, and recursively subdivides the quartic Bezier velocity controls to certify that this candidate stays below $c$ for the entire segment. For the zero-excursion Phoenix case below, it finds a timelike return whose onboard proper time is 29.596167 years; adding the assumed 300-second throat crossing gives 29.596177 years for this closed-loop candidate. Thus the five-minute input describes the throat crossing only; it is not the elapsed proper time for the complete loop. The route is nearly stationary in the arbitrary 2D local chart, and it is not Earth-placed or collision-checked. The modeled return joins the entry mouth with matching position, velocity, and acceleration, but the approach to the throat and the orientation of the finite hull are omitted. This is a kinematic CTC candidate, not a physical traveler solution: the calculator still does not derive the throat map, match the finite hull through the throat, place the route on the historical Earth/site world-tube, or clear hazards. Field-state closure, gravity, uncertainty, and return-channel coupling remain unsolved.
The exterior-return screen now accepts repeatable `--return-hazard X Y VX VY R` circles in the return plane. The center is specified at the target-mouth exit event; position and radius are in light-years, and constant velocity components are in fractions of $c$. `--return-hull-radius-m` inflates each circle by the selected hull envelope (default 3.766 m). It samples the quintic and subtracts a conservative half-step distance bound using the certified hull speed and obstacle speed; a positive remainder certifies clearance only for the declared 2D circles. A sampled overlap rejects that candidate, while a nonpositive bound is unresolved. With no hazards supplied, clearance is explicitly **unknown**, not clear. This is a useful local screen; it does not turn an Earth geocenter, topographic surface, satellite ephemeris, or 3D hull into a 2D circle automatically.
The prior $b=10$ result used the sine profile, whose acceleration steps at the stationary endpoints. With the new C2 option, the transverse component also has to be endpoint-smooth: use $y=b\sin^4(\pi u)$, not $b\sin^2(\pi u)$, so both transverse velocity and acceleration vanish where the mouth joins its static segments. For the same 10 km emitter range, 29.5962-year offset, and $b=10$ light-year excursion, this fully C2 planar profile gives a 240.195-year history, 210.599 years of moving-mouth proper time, $0.8107c$ peak speed, 41.985 light-years maximum radius, and 86.051 light-years total path. Its peak coordinate and proper accelerations are 0.2303 and 0.4705 m/s²; peak point-mass specific kinetic energy is $6.36\times10^{16}$ J/kg. The return ray intersects the prescribed moving mouth in 1998, leaving 27.798 years before the 2026 control event. Smoothing the endpoint acceleration changes the entire clock history and return geometry; it is not a cosmetic curve edit. The path is still an illustrative flat 2D mouth trajectory, not a measured Phoenix track or solved spacetime.

The sine-profile $b=10$-light-year model's calendar labels also close in its declared flat frame: the mouth history starts at 1882-03-22, the target-mouth exit is 1997-03-14 03:14:59.999966 UTC, and the return ray meets the moving mouth on 2005-01-29. These are calendar labels computed from POSIX timestamps; the calculator omits leap seconds and does not propagate UTC through TAI, TT, or TDB. A subsequent numerical audit uses relative clock differences rather than subtracting large absolute epochs: for a 2031-year TDB timing case it finds an 11.30-microsecond exit and witness-reception residual, while the naive absolute-epoch subtraction gives 91.55 microseconds. The offset's floating-point step is 7.18 microseconds, so an assumed 33-nanosecond throat crossing is unresolved by this solver. The returned material-loop proper-time value also remains 2031.0 years in ordinary float output; a decimal companion retains the assumed throat addition as 64,093,485,600.0000000333564095 seconds. That preserves the input term in the report but does not resolve a 33 ns transit within the trajectory quadrature. These numerical checks do not establish sub-microsecond accuracy or physical event matching. A mission-grade solver must use higher-precision integration in explicit dynamical time scales and a common relativistic frame.

Reproduce both scales with [`estimate_sighting_wormhole_route.py`](../scripts/estimate_sighting_wormhole_route.py); its default `--profile c2` makes acceleration vanish at both endpoints in the full planar path, while `--profile sin` reproduces the earlier baseline. With `--earth-worldline`, the solver imposes the transformed endpoint displacement and geocenter terminal velocity in the target geocenter rest chart. Its `--csv` export samples that actual 2D curve, including the terminal-velocity terms. The JSON reports the requested viewpoint span, crew duration, required rate, what the equal-clock map supplies, the smooth mouth-clock history, latest allowed pair-formation event, and a separate mission-viability ledger. Supply `--wormhole-formation-utc YYYY-MM-DDTHH:MM:SSZ` to check whether an assumed synchronized formation event precedes that history. In Earth-worldline mode, these history dates are reference-mouth clock labels anchored at the target event; the control event is Lorentz-synchronized and is not assigned its raw UTC label. A late date rejects this candidate; an early date passes only the date-ordering screen and does not establish a throat, Earth intercept, clear hull worldtube, or witness prediction. Vary the historical/control dates, throat delay, range, $\beta_{\max}$, `--transverse-excursion-ly`, and endpoint via `--earth-worldline` or `--endpoint-displacement-ly` to see how the **conditional** numbers change. The sideways excursion is part of the solved clock history, not a detached return-distance offset. The report's time, date, range, and trajectory remain uncertain; this calculation does not explain the sighting or claim that A.R.G.O. caused it.

For a zero-endpoint-displacement timing illustration ($D=0$), $\beta_{\max}=0.8$ and a desired mouth-clock lag of 2,000 years give $\mathcal T\approx10{,}669.49$ years, $\tau_A\approx8{,}669.49$ years, maximum displacement from the initial site about 2,716.96 light-years, and total mouth path length about 5,433.93 light-years. To also exercise a 1,000-light-year spatial endpoint ($D=1{,}000$ ly), the same clock lag and sinusoidal amplitude give $\mathcal T\approx9{,}880.32$ years, $\tau_A\approx7{,}880.32$ years, maximum speed about $0.9153c$, maximum displacement about 3,038.67 light-years, and total path length about 5,077.34 light-years. The peak coordinate acceleration in this second prescribed frame is about $5.42\times10^{-3}\,\mathrm{m\,s^{-2}}$. In the second case the exit and present source events are separated by 1,000 ly and 2,000 years; a straight exterior timelike return at $0.5c$ takes 2,000 years and has proper duration about 1,732 years, closing exactly at the source event. This demonstrates a chronology loop only if the wormhole signal path exists and its endpoint states match. The lag is a clock comparison, not the transit time of the photons. Reproduce the second calculation with [`estimate_smooth_wormhole_clock_offset.py`](../scripts/estimate_smooth_wormhole_clock_offset.py) using `--lookback-years 2000 --beta-max 0.8 --endpoint-displacement-ly 1000`; its `--csv` option exports sampled position, velocity, and clock readings for plotting.

Keep the mouth-clock offset, finite throat transit, and witness date separate. In a flat, static approximation, let $\Delta_{\rm clock}$ be the lag accumulated by the moving mouth, let $\delta_{\rm th}$ be the exterior-clock time spent crossing the throat, and let $D_{BW}$ be the exit-to-witness distance. For a signal launched at the present event $S$,

$$
t_X\simeq t_S-\Delta_{\rm clock}+\delta_{\rm th},\qquad
t_W\simeq t_X+\frac{D_{BW}}{c},\qquad
\Delta_{\rm clock}\simeq t_S-t_H+\delta_{\rm th}+\frac{D_{BW}}{c}
$$

is required for the witness to see the light at historical event time $t_H$. The effective past shift at the throat is $\Delta_{\rm eff}=\Delta_{\rm clock}-\delta_{\rm th}$, so the loop-margin test must use $\Delta_{\rm eff}$, not the accumulated mouth-clock lag alone. This explicitly charges the finite throat crossing instead of treating the mouth-clock offset as an instantaneous jump. The interactive scale model sets $\delta_{\rm th}=0$ because it has no solved throat metric; its “required mouth lag” is therefore a lower-bound input, not a completed continuous route. For a 10 km local exit-to-witness distance, the ordinary photon leg alone takes about $33.4\,\mu\mathrm{s}$. A 2,000-year mouth-clock lag followed by 1,000 light-years of ordinary photon travel produces a sighting only 1,000 years before $S$, not 2,000 years before it; a sighting 2,000 years before $S$ at that range would require a 3,000-year lag plus the throat-transit term. By contrast, the $0.5c$ timelike return above is a separate curve used to close the chronology loop at $S$; it is not the optical signal's travel time. A photon covers 1,000 ly in 1,000 years, reaches the source location 1,000 years before $S$, and leaves a 1,000-year loop margin in that comparison. In the general case, replace $D_{BW}/c$ with the integrated null travel time between the moving exit and witness world-tubes, including gravity and the emission direction. The 1,000-ly example is a loop-closure comparison, not a Bethlehem reconstruction: a Bethlehem mission must set $X_B$ on the historical Earth-and-witness world-tube and solve the separate light-travel leg from that event.

**What the current route calculator actually navigates.** It starts from a user-supplied witness reception event $W$ and scalar emitter-to-witness range $D$, then estimates a candidate source/emission event $P$ using $t_P=t_W-D/c$. It sizes the mouth-clock offset so the target-side mouth exits near $P$, adding the assumed throat crossing. That is a useful endpoint requirement, but it is not yet a photon trajectory to a witness: the scalar range supplies no direction, and the tool does not integrate a null geodesic to a witness world-tube or predict the received sky direction and flux. In `--earth-worldline` mode it uses ephemeris-derived Earth endpoint states and an endpoint Lorentz transform in the target geocenter's instantaneous rest frame; it samples Earth orientation and site rotation at the two endpoints only. It does not propagate a continuous Earth/site or witness worldline, solve A.R.G.O.'s Galactic motion or the Galactic potential, or screen a 3D route. Thus its output is a prescribed mouth-history and conditional event match, not a demonstrated encounter with an observer. A mission-grade sighting solution must keep $P$ and $W$ distinct, solve $P\to W$ as a future-directed null path, and intersect the actual observer world-tube within its measured event window.

<iframe src="./_static/moving-mouth-ctc.html" title="Interactive continuous moving-mouth trajectory, clock-offset, and interstellar-gas exposure calculation" loading="lazy" width="100%" height="1950" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

**The required prehistory is part of the result.** The controls now anchor the computed exterior history to a calendar year. For a 2026 control event, a 2,030.964-year mouth-clock lag (the illustrative 6 BCE Earth-center epoch) and the $\beta_{\max}=0.8$ profile require about 10,834.677 exterior years. The mouths must therefore begin their synchronized history around 8,810 BCE; the target-mouth exit occurs around 6 BCE, and the witness receives the photon after its ordinary flight time. The moving mouth accumulates about 8,803.713 years of proper time while the stationary target mouth accumulates 10,834.677 years. This is the model's continuous clock history: the signal does not jump from 2026 to 6 BCE, and the past event is not the mouth's starting point. The pair has to exist roughly 8,800 years earlier still.

That condition matters physically and narratively. In this scenario, two adjacent mouths are synchronized near the target mouth's inertial position around 8,810 BCE; one mouth then follows the plotted thousands-of-light-years trajectory and reaches present-day A.R.G.O. The other stays near the selected target position. The calculator assigns a target-side optical emission event to the date of the throat exit, then models only the timing of ordinary light from that event to the witness. It does **not** trace the A.R.G.O. photon through the throat. A same-photon interpretation would require a continuous null ray through the throat and its boundary matching; a target-side lamp or beacon would instead require a powered source there. Neither optical-transfer model is implemented in this clock-history calculation. The model assumes the pair was already formed, remained traversable throughout that history, and followed a prescribed flat-exterior trajectory. The calendar labels expose those assumptions; they do not solve the wormhole source or prove the trajectory avoids stars, gas, dust, and other hazards.

### Relativistic matter swept by the moving mouth

The 5,518-light-year exterior path also crosses interstellar matter. Add a first exposure ledger even before the star-by-star route is known. For hydrogen-nucleus density $n_H$, effective projected interaction area $A_{\rm eff}$, path coordinate $s$, and instantaneous mouth speed $\beta(s)c$ relative to stationary gas, the number of hydrogen nuclei in the swept column and their kinetic energy in the mouth frame are

$$
N_H=n_HA_{\rm eff}L,\qquad
E_{\rm inc}=n_HA_{\rm eff}m_pc^2\int_0^L\left[\frac{1}{\sqrt{1-\beta(s)^2}}-1\right]ds.
$$

Here $L=\int ds$ is the total path length. This is the incoming kinetic-energy scale **if the particles are stopped or captured**; it is not a prediction that all of it is absorbed. If the throat or its supporting field deflects the gas, the outgoing particle momentum and the field's backreaction must be solved instead. The calculation assumes hydrogen at rest in the chosen exterior frame and a uniform density, and omits helium, dust, magnetic structure, and cloud transitions. Local hydrogen measurements vary by direction: one Pioneer analysis reported roughly $0.05$–$0.06\,\mathrm{cm^{-3}}$, while nearby sightlines have yielded about $0.03$ and $0.20\,\mathrm{cm^{-3}}$; these are reference scenarios, not a Galactic path average ([Wu et al., 1988](https://ntrs.nasa.gov/citations/19880062082); [Dupree & Baliunas, 1977](https://ntrs.nasa.gov/citations/19780031572)).

For the displayed $\beta_{\max}=0.8$ route and $n_H=0.05\,\mathrm{cm^{-3}}$, the integrated exposure is about $2.61\times10^{24}$ hydrogen nuclei and $1.46\times10^{14}\,\mathrm{J}$ of incident kinetic energy per square metre. A hydrogen nucleus (a proton for ionized gas) encountered at peak speed carries about $625\,\mathrm{MeV}$ in the mouth frame. If the full $41.0\,\mathrm{m^2}$ circular frontal footprint implied by A.R.G.O.'s 23.7-ft outer diameter coupled to that column, the incident energy scale would be about $6.0\times10^{15}\,\mathrm{J}$ (roughly 1.44 megatons of TNT equivalent). The concept drawing does not define the mouth's cross-section, and this footprint is only a comparison. A Faraday cage and reflective Aluminet are not credited with removing this particle energy; any shielding or matter-deflection field needs its own momentum, energy, and stress calculation.

The new interactive integrates the energy exposure along the same speed history used for the mouth-clock calculation. Its density and projected-area controls let readers vary the scenario, while the logarithmic graph compares energy per square metre with the total at the chosen area. This is a useful first environmental screen, not a collision-clearance certificate: the next route solver must replace uniform gas with spatially varying gas and dust columns, include stars and compact objects, and propagate the mouth-supporting field through those environments.

The zero-displacement example is the more relevant sighting geometry: idealize the target mouth as fixed at one inertial coordinate and the other as leaving and later returning to that same coordinate beside A.R.G.O. At the final control event, the traveling mouth's clock is 2,000 years behind the stationary mouth's; an ideal equal-clock signal entering the lagging mouth can therefore exit the stationary mouth at its 2,000-year-earlier event. The body and crew of A.R.G.O. need not make the excursion, but the *mouth* does: the example sends it on about 5,434 light-years of total exterior travel over 10,669 years. If the story requires that no matter—including either wormhole mouth—ever travels away, this conventional comparator fails that premise and a different spacetime source is required. The signal-order map remains positive, so this supplies a conditional single past emission, not the reverse-ordered mind-journey. A fixed target coordinate does not follow Earth; a real encounter must use Earth's rotating, orbiting world-tube and the witness's actual position, then integrate the outgoing photon path.

This is a kinematic mouth-history input, **not a solved wormhole spacetime**. It assumes the mouths can be synchronized, kept traversable through a journey spanning thousands of light-years, accelerated along the specified history, and matched through a throat. The calculation does not solve the Einstein equations for that dynamic geometry, provide its supporting stress-energy, or include curvature and gravitational time shifts. The target lag is a scenario input. For a particular mission, solve for mouth histories so the complete identification map sends $E_A$ to an exit event at the chosen place and date; include finite throat transit and endpoint uncertainty. A 2,000-year offset is only a round-number demonstration, not an identification of the Star of Bethlehem's date.

### Xendra timing and aperture scale check

Misión Rahma Perú's published interview recounts an experience in which Sixto Paz Wells described a luminous crescent about 10 m across, a trip to Morlen/Ganymede said to be about 600 million km away, roughly five days of experienced duration, and about 15 minutes elapsed on Earth. The page characterizes Xendra as a dimensional door or space-time threshold. A [separate Xendra overview by Sixto Paz Wells](https://www.sixtopazwells.com/el-xendra-una-de-las-iniciaciones-en-rama/) describes it as concentrated light and gives a wider visual range, including a whitish or blue cloud-like glow and a luminous circle over 10 m across; it also distinguishes physical, astral, and spiritual experiences and describes repeated initiations. These are **reported narrative inputs**, not measurements; neither page provides synchronized clocks, a measured path, or calibrated range. [Misión Rahma Perú interview](https://misionrahmaperu.org.pe/entrevista-a-sixto-paz-wells/)

Using the rounded distance and Earth interval only as a consistency exercise,

$$
\Delta t_E=15\,\mathrm{min}=900\,\mathrm{s},\qquad
D=6.0\times10^8\,\mathrm{km},\qquad
c\Delta t_E\approx2.698\times10^8\,\mathrm{km},
$$

so

$$
\frac{D}{c\Delta t_E}\approx2.22.
$$

If these represented an ordinary straight-line displacement and Earth-frame travel interval, the implied average speed would be about $2.22c$, incompatible with a timelike path in special relativity. A wormhole account would have to specify a shorter traversable path through the throat, the mouth worldlines, and the exterior clock map. The additional ratio $5\,\mathrm{days}/15\,\mathrm{min}=480$ compares an estimated experienced duration with elapsed Earth time; because the first quantity is subjective testimony, this ratio is not a measured proper-time dilation. It cannot determine a Lorentz factor or a mouth-clock offset.

The design translation is deliberately modest: call the endoscope's witness-visible, finite luminous aperture a **Xendra-inspired threshold**. Its crescent, circle, or diffuse glow; angular size; spectrum; brightness; and duration must be generated by the tip's emission/scattering model and a null path to each witness. Captured scene photons still need their own return-channel solution to A.R.G.O. The reported 10 m scale can be offered as an adjustable visual reference only; it is not evidence that such an aperture existed or that it is the right scale for the Bethlehem mission. Repeated appearances are allowable scenarios, but must arise from a continuous source history and computed light paths.

These smooth one-axis examples isolate the clock offset and a selected endpoint displacement. They do **not** yet connect a specified present A.R.G.O. site to a historical Bethlehem location. The mission-scale solver must replace them with two three-dimensional mouth world-tubes, enforce their actual present and past endpoint states, and recompute both proper clocks and the throat matching map. The thousands-of-light-years mouth excursions show the scale of this particular history; they are not evidence that Astrarium has navigated that route.

### What the photons would have to reproduce

At $X_B$, the propagated optical field must reach the witness along a future-directed path and predict the observed angular position, brightness, spectrum, polarization, and duration. For one observer this might be a point-like flash. To resemble a structured craft to several observers, it must produce the corresponding wavefronts and parallax at each observer, not simply paint the same sky coordinate for everyone. Radar, infrared, sound, shadows, or interaction with matter would each require an additional channel and energy-momentum accounting. The historical Star account does not provide enough measured data to solve that inverse problem, so Astrarium should treat observer positions, date, and optical signature as explicit scenario ranges.

For the crew to *see* the earlier scene, solve the return information map too. If the throat admits signals in both directions, photons or sensor data from the witness event could cross from $B$ to $A$ and arrive aboard the stationary ship at a later event. That would provide a physical view-data stream; it would not transport consciousness as a known physical field. The model still needs the channel's bidirectional transfer functions and a defined way for the crew to turn the received data into the experience indexed by $q(\tau_A)$.

(could-dark-matter-act-as-the-witness-visible-lens)=
### Could dark matter act as the witness-visible lens?

This is a useful optical idea, with a strict division of labor: in the adopted gravity-only model, a gravitational lens redirects or magnifies photons that already exist, while dark matter itself neither emits nor absorbs or reflects visible light. A lens could therefore make background stars or another source appear shifted, brightened, split into images, or briefly ring-like. It cannot create the luminous source, carry the endoscope, or provide a past-directed signal. In the mission, it is an optional **appearance mechanism**, not the temporal drive. In an ordinary local-lens version, the lensing mass must already be present at the historical event, so a material delivery route or a specified local formation process would be needed. The lead field-only version instead requires one global solution whose dark-sector stress-energy is present at that event and whose metric also supplies the chronology-changing photon path from A.R.G.O.; it cannot add a probe or independently place the lens there. Both versions must solve the source, curvature, and photon paths in the same spacetime, and neither is established by the point-lens calculation.

The point-lens model also makes a specific prediction that matters for a sighting. Let $\beta$ be the unlensed angular offset between source and lens and $u=\beta/\theta_E$. The two apparent image positions and their combined magnification are

$$
\theta_{\pm}=\frac{\theta_E}{2}\left(u\pm\sqrt{u^2+4}\right),\qquad
\mu_{\pm}=\frac12\pm\frac{u^2+2}{2u\sqrt{u^2+4}},\qquad
\mu_{\rm tot}=|\mu_+|+|\mu_-|=\frac{u^2+2}{u\sqrt{u^2+4}},\qquad
\Delta\theta=\theta_E\sqrt{u^2+4}.
$$

The negative sign of $\mu_-$ marks the reversed image parity; its measured flux uses $|\mu_-|$. The point-lens calculation therefore predicts not one craft-like object but a pair of images with a calculable brightness ratio $|\mu_+|/|\mu_-|$, separation $\Delta\theta$, and relative arrival delay. The interactive readout reports these observables alongside the mass and acceleration needed for the chosen $\theta_E$. The $\theta_E=1^\circ$ example is visibly large: at $u=1$, $\Delta\theta=\sqrt5\,\theta_E\approx2.24^\circ$, while exact alignment gives an ideal Einstein ring $2^\circ$ across. This is a broad pair or ring, not an unresolved point; the historical target card lacks a calibrated angular extent with which to claim that it matches a reported sighting.

For a visual scale comparison, take the Xendra-inspired 10 m luminous threshold as a hypothetical circle 10 km from an observer. Its angular diameter is $10\,\mathrm m/10{,}000\,\mathrm m=0.001$ rad $=3.44$ arcmin. An exactly aligned point-source lens would need $\theta_E=0.02865^\circ$ to make a ring of that apparent diameter; at $u=1$, the point-source image pair would instead be separated by $\sqrt5\,\theta_E=3.84$ arcmin. In the distant-source thin-lens limit, a point lens 10 km away then requires $M=8.42\times10^{23}$ kg ($0.141$ Earth masses), with Einstein impact parameter $b_E=5$ m. The axisymmetric ring condition requires the same projected mass enclosed within that 5 m radius, an average projected density of $1.07\times10^{22}\,\mathrm{kg\,m^{-2}}$. For the point-mass comparator, the Newtonian acceleration at the observer is $5.62\times10^5\,\mathrm{m\,s^{-2}}$ (about 57,300 $g$), and the radial differential acceleration across 2 m is about $225\,\mathrm{m\,s^{-2}}$ (23 $g$). These are deliberately conditional scale estimates, not predictions for the historical Star or Xendra accounts: 10 km is an assumed viewing distance, the 10 m figure is a narrative design reference, and an extended lens needs its own profile and full Earth–lens ray solution. The comparison shows that reducing the apparent feature from the one-degree example does not make a nearby gravitational lens into a plausible light projector; the required compact projected mass remains the obstacle.

At exact alignment ($u=0$), an ideal point source forms an Einstein ring and the geometric-optics point-source magnification diverges. Integrating over a finite source or solving in wave optics regularizes that ideal divergence ([Takahashi & Nakamura](https://arxiv.org/abs/astro-ph/0601701)); an extended lens profile changes the caustic and image pattern, but does not by itself guarantee finite point-source magnification. Away from alignment, the point lens predicts two displaced images and a smooth magnification change as the lens moves. It does not predict a self-luminous disk or a saucer outline. A real sighting fit should compare this paired-image and time-dependent light-curve signature with measured angular positions and brightness, rather than treating any brightening as a successful match.

For a point-mass lens, the finite-distance thin-lens equation is

$$
\theta_E=\sqrt{\frac{4GM}{c^2}\frac{D_{LS}}{D_LD_S}},\qquad
M=\frac{c^2D_L\theta_E^2}{4G}\frac{D_S}{D_{LS}},
$$

where $D_L$ is observer-to-lens distance, $D_S$ observer-to-source distance, and $D_{LS}=D_S-D_L$ in the Euclidean thin-lens setup. When $D_S\gg D_L$, the factor $D_S/D_{LS}$ approaches one and this reduces to the distant-source approximation. As a scale check in that limit, an Einstein angle of $1^\circ$ for a lens only $10\,\mathrm{km}$ away requires $M\approx1.03\times10^{27}\,\mathrm{kg}$, about $0.54$ Jupiter masses; the corresponding point-mass gravitational acceleration at that distance is about $6.8\times10^8\,\mathrm{m\,s^{-2}}$. A second warning is the tidal gradient: across a $2\,\mathrm m$ body at that distance, the Newtonian differential acceleration is $\Delta a\approx2GML/r^3\approx2.75\times10^5\,\mathrm{m\,s^{-2}}$, roughly $28{,}000\,g$. This is a local scale estimate, not a structural-survival model, but it makes the nearby point-lens configuration plainly incompatible with an ordinary witness environment. The mass has a Schwarzschild radius of about $1.53\,\mathrm m$. A point-lens equation does not specify the dark matter’s physical size or density, so it cannot say whether the lens would form a horizon: an extended distribution outside that radius need not be a black hole, while concentrating the mass within its Schwarzschild radius would. For a source only slightly behind the lens, the finite-distance correction $D_S/D_{LS}$ makes the required mass larger. This is not a safe or plausible Earth-side device. For the 1-degree example, the Einstein impact parameter is $b_E=D_L\theta_E\approx175\,\mathrm m$, so $b_E/D_L\approx0.0175$ and $r_s/b_E\approx0.0087$, where $r_s=2GM/c^2$; these dimensionless values make the small-angle, weak-field lens formula useful as an order-of-magnitude screen, while higher-order deflection and the actual extended profile still matter for precision. “Close to the observer” alone does not invalidate a thin-lens calculation; its validity depends on small ray angles, weak field at impact, a sufficiently thin lens, and the stated source-lens-observer geometry. Real predictions must use the extended mass profile, finite source size, lens-source-observer geometry, transverse motion, and the full null-geodesic map; the point-mass formula is only a diagnostic estimate ([NASA/STScI point-lens equations](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2013/06/STScI-01EVSRBB8T21MXEQZD5YPHQWW2.pdf); [NASA on dark matter and lensing](https://science.nasa.gov/dark-matter/)).

The mass scale is not solely a point-mass artifact. For an axisymmetric thin lens, the Einstein-ring condition fixes the projected mass enclosed within $b_E=D_L\theta_E$:

$$
M_{2\mathrm D}(<b_E)=\frac{c^2}{4G}\frac{D_LD_S}{D_{LS}}\theta_E^2.
$$

Thus, spreading an axisymmetric lens inside the Einstein radius does not remove the enclosed-mass requirement for that ring scale. A non-axisymmetric profile can produce shear, caustics, and a different image pattern; any claim that it reduces the mass needed for the same sighting observables must solve its full two-dimensional lens equation. This relation still assumes a thin lens and small-angle geometry, so the one-degree example is a scale diagnostic rather than a precision prediction.

#### Minimum computable test for an extended, saucer-like lens

For a static weak-field thin lens, project the dark-matter density onto the lens plane, $\Sigma(\boldsymbol\xi)=\int \rho_{\rm dm}(\boldsymbol\xi,\ell)\,d\ell$. The image map is then

$$
\boldsymbol\beta=\boldsymbol\theta-\frac{D_{LS}}{D_S}\widehat{\boldsymbol\alpha}(D_L\boldsymbol\theta),
\qquad
\widehat{\boldsymbol\alpha}(\boldsymbol\xi)=\frac{4G}{c^2}\int d^2\boldsymbol\xi'\,\Sigma(\boldsymbol\xi')\frac{\boldsymbol\xi-\boldsymbol\xi'}{|\boldsymbol\xi-\boldsymbol\xi'|^2}.
$$

For each source direction $\boldsymbol\beta$, solve this two-dimensional equation for every image $\boldsymbol\theta_i$. The local image distortion is given by the Jacobian $\mathcal A_{ab}=\partial\beta_a/\partial\theta_b$ and signed magnification $\mu_i=1/\det\mathcal A|_{\boldsymbol\theta_i}$; observed flux uses $|\mu_i|$. Surface brightness follows the source with the appropriate gravitational frequency shift, while image area and total flux change. A finite source must be mapped across every image branch, and caustics require finite-source or wave-optics treatment. This produces a concrete falsification test for the “saucer-like lens” idea: specify $\Sigma$, the background source image, and observer geometry, then check whether the resulting image is a single extended feature or the multiple arcs/images predicted by the map. A lens does not supply the background light or make a self-luminous opaque hull. This ordinary lens equation is only an optical appearance model in its weak-field, thin-lens regime; it cannot represent A.R.G.O.'s chronology-changing path, for which the full time-dependent metric and null geodesics are required ([thin-lens formalism](https://wwwmpa.mpa-garching.mpg.de/~komatsu/lectureseries/S_Hilbert_Gravitational_Lensing.pdf)).

For a multi-witness report, repeat the image calculation separately for every observer at the reported event. Each observer has a different worldline, local sky tetrad, lens-source-observer geometry, and possibly a different set of image branches; do not copy one witness's apparent image across the map. In the static, small-angle thin-lens control model, a transverse observer baseline $B$ shifts the relative source-lens angle approximately by

$$
\Delta\beta\simeq B\left(\frac{1}{D_L}-\frac{1}{D_S}\right),\qquad \Delta u=\frac{\Delta\beta}{\theta_E},
$$

where $D_L$ and $D_S$ are observer-to-lens and observer-to-source distances and $u$ is the source offset in Einstein-angle units. The interactive visualizes this parallax for two observers while holding the line-of-sight distances fixed; it caps the transverse baseline at $0.01D_L$ and the plotted shift at $3\theta_E$. With the initial controls, the lens is 10 km away, the Einstein angle is about $1.0015^\circ$, and the second observer is 50 m transverse to the line of sight from the first; the predicted relative alignment changes by $\Delta u\approx0.286$. This pronounced parallax is a consequence of the deliberately nearby lens geometry, not a historical Earth/site reconstruction. The display also reports the point-lens relative image-arrival delay separately for each observer. For the chronology-changing mission, integrate each past-linked null bundle to its own witness world-tube in the common global metric and compare the predicted direction, angular size, brightness, color, motion, and timing with that observer's record. Shared apparent motion across separated witnesses is a constraint on the wavefront geometry, not proof that they saw the same material object. Until all observer-specific predictions come from the same source, lens, and metric solution, the lens is a one-view illustration rather than a reconstructed sighting.

The control bound can now be tied to this particular lens scale. As one deliberately simple maneuver—not a minimum-control solution—suppose the full $1.03\times10^{27}\,\mathrm{kg}$ lens is translated transversely through one Einstein radius, $L=D_L\theta_E\approx174.53\,\mathrm m$, and brought to rest. The minimum-peak-acceleration profile from the preceding section gives

$$
a_{\max}=\frac{4L}{T^2},\qquad
v_{\rm peak}=\frac{2L}{T},\qquad
K_{\rm peak}=\frac{2ML^2}{T^2}.
$$

For $T=1$ day this is $a_{\max}\approx9.35\times10^{-8}\,\mathrm{m\,s^{-2}}$, $v_{\rm peak}\approx4.04\times10^{-3}\,\mathrm{m\,s^{-1}}$, and a temporary kinetic-energy scale $K_{\rm peak}\approx8.37\times10^{21}\,\mathrm J$; for $T=1$ Julian year the corresponding values are $7.01\times10^{-13}\,\mathrm{m\,s^{-2}}$, $1.11\times10^{-5}\,\mathrm{m\,s^{-1}}$, and $6.27\times10^{16}\,\mathrm J$. The kinetic energy could in principle be recovered by an ideal reversible actuator, so these are not total energy-consumption figures. This thought experiment assumes a rigid point mass and a chosen one-Einstein-radius repositioning; the lens could instead form in place, and an extended cloud would have internal dynamics. It omits the enormous gravitational field already implied by placing this mass 10 km away, the scalar-field energy and momentum, and the cost of forming or holding the profile. It connects the point-lens mass to a control scale without claiming that this lens is an achievable or chronology-changing configuration.

For a moving lens, the characteristic Einstein-radius crossing time is $t_E=\theta_E/\mu_{\rm rel}$, where $\mu_{\rm rel}$ is the apparent lens-source relative angular speed ([standard microlensing definition](https://doi.org/10.3847/1538-4357/acba8f)). The corresponding projected speed across the Einstein radius in the lens plane is $v_{\rm L,proj}=D_L\mu_{\rm rel}=D_L\theta_E/t_E$. This is a lens-plane projection, not necessarily the lens's physical speed: source and observer motion contribute to $\mu_{\rm rel}$. The finite-distance factor $D_S/D_{LS}$ belongs in the Einstein-angle/mass relation above, not in this projected crossing-speed identity. The interactive reports the projected scale for a selected $t_E$. The observed light-curve width also depends on source alignment, source size, and the mass profile, so it should not be equated automatically with a report's full sighting duration.

Lensing also gives different images different arrival times because their null paths have different lengths and cross different gravitational potentials ([Wong et al., H0LiCOW XIII](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2020/01/STScI-01EVSQRYF4KRPRMVXBHVR8Q8SG.pdf)). In the nearby, static point-mass limit, the image-to-image delay is

$$
\Delta t_{+-}=\frac{4GM}{c^3}\left[\frac{u}{2}\sqrt{u^2+4}+\ln\!\left(\frac{\sqrt{u^2+4}+u}{\sqrt{u^2+4}-u}\right)\right].
$$

For the interactive's default scale ($M\approx0.54$ Jupiter masses and $u=1$), this is about $21$ nanoseconds. The path delay is not a signal sent into the past: each image follows a future-directed null path, and the lens only changes the relative arrival times of copies of the same background event. Galaxy-scale lenses can produce much longer delays because their masses and path geometry are vastly larger; that does not turn lensing into a route for the endoscope or a controllable chronology channel.

<iframe src="./_static/dark-matter-lens.html" title="Interactive lensing and collisionless dark-matter cloud dynamics" loading="lazy" width="100%" height="2700" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

**Transparent-Plummer photon check.** The gravity-only picture can be made quantitative without pretending the halo absorbs light. For a static Plummer potential $\Phi(r)=-GM/\sqrt{r^2+a^2}$, first-order weak-field propagation along an unperturbed ray of impact parameter $b$ gives

$$
\alpha(b)=\frac{2}{c^2}\int_{-\infty}^{\infty}\frac{\partial\Phi}{\partial b}\,dz
=\frac{4GMb}{c^2(b^2+a^2)},\qquad
\Delta t_{\rm Shapiro}(b;L)=-\frac{2}{c^3}\int_{-L}^{L}\Phi\,dz
=\frac{4GM}{c^3}\operatorname{asinh}\!\left(\frac{L}{\sqrt{b^2+a^2}}\right).
$$

The [reproducible photon-path calculation](../scripts/audit_plummer_photon_path.py) uses the interactive cloud sliders' default mass and radius ($M\approx3.02\times10^{18}$ kg, $a\approx8.91\times10^5$ m), a grazing ray $b=a$, and endpoints one AU to either side. It finds $\alpha\approx1.04\times10^{-9}$ arcsec and a positive Shapiro excess of $3.70\times10^{-16}$ s. In the adopted collisionless model, direct dark-matter absorption and scattering probabilities are exactly zero; the photons pass through and the metric changes their path. The excess is $1.73\times10^{26}$ times smaller than the $2030.9644$-year illustrative lookback used elsewhere in the mission. This particular default cloud is optically transparent but far too diffuse to make a meaningful guide in this geometry, and its positive delay still goes forward in time. The [machine-readable result](_static/plummer-photon-path.json) is a first-order straight-ray calculation, not a self-consistent cloud evolution or a chronology-violating ray solution.

The thin-lens panels above solve an algebraic image equation; they do not integrate a photon's path through a spacetime metric. The following independent benchmark does: it numerically integrates the exact equatorial null-geodesic equation outside a static Schwarzschild point mass. This is a controlled gravity-only example of the premise that dark matter need not absorb light to affect it. The point mass represents a compact lens, not a realistic dark-matter cloud; the calculation demonstrates bending and capture, not chronology change.

<iframe src="./_static/schwarzschild-null-ray.html" title="Numerically integrated null geodesic around a compact Schwarzschild point-mass lens" loading="lazy" width="100%" height="1180" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

The capture boundary is set by the Schwarzschild photon sphere: the critical impact parameter is $b_{\rm crit}=3\sqrt{3}GM/c^2\approx2.598r_s$. Rays above it scatter and escape; rays below it cross the horizon. Neither outcome is a conduit that stores or carries photons. The numerical output provides two useful checks: in the weak-field case $b=100r_s$, it gives $1.1631^\circ$ bending versus the leading $1.1459^\circ$ estimate and a coordinate-time excess of about $18.00r_s/c$; in the flat-space limit, the bending and time excess both tend to zero. Near capture, $b=2.60r_s$ produces about $390^\circ$ of bending before escape, while $b=2.59r_s$ is captured. These values are dimensionless scale checks, not a dark-matter-cloud prediction. For every escaping ray in this static benchmark, the Schwarzschild time coordinate increases along the future-directed path. Reaching a witness event that is earlier on the same Earth history still requires a different, chronology-violating global spacetime, plus a self-consistent source for that spacetime ([strong-field null-geodesic analysis](https://doi.org/10.1103/PhysRevD.66.103001)).

The compact point lens is not a smooth halo. The next calculation replaces its singular mass with a Plummer density profile, $\rho(r)\propto(1+r^2/a^2)^{-5/2}$, and asks how the halo core changes the projected mass needed for the same ring. In the default 10 km observer–lens geometry, the point-mass requirement is $8.34\times10^{23}\,\mathrm{kg}$. Setting the core radius equal to the 4.98 m Einstein impact radius doubles the required total mass and implies a central density about $4.5\times10^{42}$ times the local smooth-halo reference. If that same 4.98 m Plummer profile is instead normalized to the local smooth-halo density, its deflection is only $1.10\times10^{-46}$ rad—about $4.5\times10^{42}$ below the selected ring's target. This is a local same-profile comparison, not an integral through the entire Galactic halo. A further Newtonian equilibrium screen uses the isolated isotropic Plummer virial relation $\sigma_{1D}^2=\pi GM/(32a)$ and the dynamical scale $t_{\rm dyn}=\sqrt{a^3/(GM)}$. At the default lens point, these imply global one-dimensional RMS speed $\sigma_{1D}\approx1.5\times10^6\,\mathrm{m\,s^{-1}}$ and $t_{\rm dyn}\approx1.1\,\mu\mathrm{s}$. The short dynamical time is not evidence of instability: the Plummer density and potential have a positive isotropic collisionless equilibrium distribution $f(\mathcal E)\propto\mathcal E^{7/2}$ for positive binding energy $\mathcal E$ ([Plummer 1911](https://doi.org/10.1093/mnras/71.5.460)). It does not prove formation, stability under perturbations, or control. The [updated machine-readable report](./_static/plummer-vlasov-equilibrium.json) also applies a uniform 1% velocity increase: the ideal virial model remains bound by total energy, changing from $-5.50\times10^{36}$ J to $-5.39\times10^{36}$ J; a uniform speed increase of about 41.4% would bring this model to zero total energy. This is a global energy screen, not evidence that the density stays close to Plummer during time evolution. A published orbital-stability theorem for spherical Vlasov–Poisson equilibria assumes compact support ([Lemou, Méhats & Raphaël](https://arxiv.org/abs/1007.4095)); the exact Plummer sphere has an infinite tail, so that theorem does not directly certify this profile. At this default point $r_s/a\approx5.0\times10^{-4}$ and $\sigma_{1D}/c\approx0.0049$, so Newtonian dynamics is a reasonable first local source screen; the chronology-changing metric and photon paths still require a relativistic solution. The [reproducible Vlasov equilibrium audit](./_static/plummer-vlasov-equilibrium.json), generated by [`audit_plummer_vlasov_equilibrium.py`](../scripts/audit_plummer_vlasov_equilibrium.py), integrates $4\pi f(\mathcal E)v^2$ over bound velocities at eight radii and recovers the analytic Plummer density with maximum relative error below $6\times10^{-16}$. This validates the assumed Newtonian equilibrium distribution for the selected profile; it does not model how the cloud is assembled or steered. To probe response, a separate [finite-$N$ softened $N$-body run](./_static/plummer-kick-response.json) samples that distribution, applies a 1% isotropic velocity increase, and evolves both the kicked realization and an unperturbed control with leapfrog integration. For 512 particles, softening $0.02a$, and a $0.005t_{\rm dyn}$ step, the half-mass-radius ratio stays between 0.9986 and 1.0401 over $5t_{\rm dyn}$ (about $5.26\,\mu\mathrm{s}$); energy drift is below $1.8\times10^{-6}$. Radial quantiles expose a worse limit: the inner-10%-radius response is 5.7% in this run and 5.7–8.1% across the [resolution/softening comparison](./_static/plummer-kick-convergence.json), while the outer-90%-radius response stays below 0.9%. More directly, the projected mass inside the Einstein impact radius $b=a$ shifts by up to 1.8 percentage points of total mass in the baseline run and 1.6–3.3 points across variants. Since the analytic Plummer lens has $M_{2D}(<a)=0.5M$, this corresponds to about 3.1–6.6% of the nominal enclosed lens mass, represented by only about 4–17 particles. The compact lens core is therefore under-resolved; these runs do not show that the lensing profile survives the kick. Higher particle counts and convergence of the projected mass profile at the Einstein impact radius are required before a source-survival conclusion. The [interactive projected-mass profile](./_static/plummer-kick-profile.html) scrubs time and impact radius against the analytic Plummer curve. The next step is to evolve a perturbed initial distribution under Vlasov–Poisson (and any explicitly modeled actuator) and quantify whether it can form or steer this profile while conserving total energy and momentum. The interactive also displays $\tau_{\rm DM,EM}=0$ and $\mathcal T=1$ for direct absorption and scattering: the modeled photons pass through the dark matter, while the metric bends and focuses their bundle. It flags when the halo is no longer thin compared with the source/lens distances or when its potential calls for a stronger-field solution. This is a profile diagnostic, not a claim that collisionless dark matter can be assembled or controlled.

<iframe src="./_static/plummer-darkmatter-lens.html" title="Interactive finite Plummer dark-matter halo gravitational lens model" loading="lazy" width="100%" height="1200" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

The most defensible near-term use is as a **simulation layer**: ray-trace the ordinary witness light through an explicitly chosen lens profile, compare its predicted angular track and magnification against the reported sighting, and display the mass and tidal consequences beside the image. If that computation requires a compact mass whose gravity would disrupt the witness environment, the lens hypothesis fails for that geometry. Even a viable optical fit would explain only what witnesses see; it would not close the time-travel route or the return image channel.

The channel also closes chronology: if $S$ can influence $X_B$ in Earth's past and $X_B$ can send light forward to an event that reaches $S$ along an ordinary timelike path, the chain is a closed causal loop with a timelike leg. In a smooth Lorentzian spacetime, the causal push-up property then implies that the spacetime contains a closed timelike curve. The full model must therefore select and apply a self-consistency rule to the signal and any repeated visits. For navigation, it must additionally check the throat, both mouths, the signal tube, and all intersecting matter world-tubes. No clearance result is valid where the supporting geometry or its hazards are unspecified.

Finally, this construction maps signal events; it does not yet derive the crew's five-minute subjective experience. The wormhole clock offset alone does not specify how the crew observes or remembers events along the channel. Near the stationary endpoints, the equal-clock map is approximately $T_B=T_A-\Delta_{\rm clock}$, so $dT_B/d\tau_A\approx+1$: successive emissions are shifted into the past, but their exit events remain in forward order. This candidate can produce a selected past appearance; it does not by itself produce the requested reverse-ordered experience $dq/d\tau_A<0$ or make stars appear to move backward. A completed mission model needs an explicit continuous map $q(\tau_A)$ between onboard proper time and the remote events represented in the crew's experience, plus a physical information/decode model. The proper-time integral of a photon is zero, so it cannot be used as the crew's clock.

## 4. Stress-energy and known obstacles

### 4.1 When the craft is a spacetime bubble

The product premise that Astrarium's saucer hull is enclosed by a moving spacetime bubble should be modeled separately from the moving-mouth wormhole above. A bubble warp metric and a wormhole throat are different geometries with different causal structures and source terms; equations from the two cannot be combined as though they described one device. An Alcubierre-type bubble can transport a payload through a chosen exterior history in its standard construction, but that ansatz does not by itself provide a past-directed exterior arrival. Superluminal bubble configurations raise separate horizon and causality issues; historical time travel requires a full global construction, not just a local bubble around the hull.

For a transparent, axisymmetric saucer candidate, use cylindrical coordinates $ (t,x,\rho,\phi) $ with symmetry axis $x$. Define a compact, at least twice continuously differentiable profile with a flat interior and exterior,

$$
f(x,\rho,t)=F\!\left(\frac{\sqrt{(x-X(t))^2/a^2+\rho^2/b^2}-1}{\delta}\right),
\qquad v(t)=\dot X(t),
$$

where $a$ is the axial semiaxis, $b$ the radial semiaxis, and $F(s)=1$ for $s\le-1/2$, $F(s)=0$ for $s\ge1/2$, with a smooth transition between them. The dimensionless $\delta$ sets the wall width in the ellipsoidal coordinate; physical normal thickness varies over the surface. The oblate/saucer geometry uses $a<b$. The line element

$$
ds^2=-c^2dt^2+[dx-v(t)f(x,\rho,t)dt]^2+d\rho^2+\rho^2d\phi^2
$$

is an **ansatz**, not a derived solution. At $f\simeq1$, the hull is carried near $x=X(t)$; outside the wall $f\simeq0$, the metric is Minkowski in these coordinates. The hull world-tube, bubble interior, and finite transition layer are distinct objects. The field wall is not a material collision surface by definition. The metric is regular only if the selected $F$, its derivatives, $X(t)$, and boundary behavior meet the needed smoothness conditions; sharp edges make curvature and source terms singular or distributional.

In ADM form this ansatz has lapse $N=1$, spatial metric $h_{ij}=\delta_{ij}$ in Cartesian coordinates, and shift $\beta^x=-vf$. Its Eulerian observers have four-velocity normal to the $t=\mathrm{constant}$ slices and measure energy density $\epsilon=T_{\mu\nu}n^\mu n^\nu$. For a constant-velocity, one-dimensional bubble segment, the Einstein constraint gives

$$
\epsilon=-\frac{c^2}{32\pi G}\left[\left(\frac{\partial (vf)}{\partial y}\right)^2+
\left(\frac{\partial (vf)}{\partial z}\right)^2\right],
$$

where $y,z$ are transverse Cartesian coordinates; equivalently, the negative density is proportional to the squared transverse gradient of the shift. For a compact, rapidly decaying shift in this unit-lapse flat-slice metric class, the pointwise Eulerian density is negative somewhere for the chosen profile; this is a result for this ansatz, not a theorem that all warp metrics violate the WEC. Acceleration $\dot v\ne0$, axisymmetric wall stresses, and nonzero shear require the full Einstein tensor and all stress components; the displayed constraint alone is not a complete source audit. For any proposed $F,a,b,\delta,X(t)$, compute $T_{\mu\nu}=c^4G_{\mu\nu}/(8\pi G)$, verify $\nabla_\mu T^{\mu\nu}=0$, regularity, and the relevant energy conditions before claiming a sourced solution.

An order-of-magnitude calculation illustrates why a saucer silhouette is not enough to specify a drive. Near a locally planar wall with characteristic normal thickness $L$, take a shift change of order $v$ across $L$. Then

$$
|\epsilon|\sim\frac{c^4}{32\pi G}\left(\frac{v}{c}\right)^2\frac{1}{L^2}
\approx 1.21\times10^{42}\left(\frac{v}{c}\right)^2\left(\frac{1\,\mathrm m}{L}\right)^2\mathrm{J\,m^{-3}}.
$$

For a 10 m axial semiaxis, 20 m radial semiaxis, dimensionless wall parameter $\delta=0.1$, and $v=0.1c$, the coordinate transition thickness is $\delta/|\nabla q|=1$ m at the two axial tips and 2 m at the equatorial rim. The profile does not change uniformly across that distance: $|F'(u)|$ peaks at $15/8$ in the middle of the layer. Therefore the steepest effective gradient length is $1/(|F'|_{\max}|\nabla q|)=0.533$ m at the axial tips. The corresponding peak Eulerian density magnitude is

$$
|\epsilon|_{\max}=\frac{c^2v^2}{32\pi G}\left(\frac{15}{8\delta\min(a,b)}\right)^2\approx 4.23\times10^{40}\,\mathrm{J\,m^{-3}}.
$$

This is the exact peak of the constraint density for the chosen translating profile, not the full stress tensor. For the integral, take $s=(q-1)/\delta$, $q=\sqrt{(x/a)^2+(\rho/b)^2}$, and $u=s+1/2$ in the transition layer $-1/2<s<1/2$; set $F=1-10u^3+15u^4-6u^5$ there and use the constant plateaus outside. This yields a $C^2$ metric profile and makes the quadrature reproducible. Direct integration of its Hamiltonian-constraint density gives

$$
\int \epsilon\,dV=-1.4411\times10^{43}\,\mathrm J,
\qquad \frac{1}{c^2}\int\epsilon\,dV=-1.6034\times10^{26}\,\mathrm{kg}.
$$

For this profile, the three-dimensional integral reduces exactly to

$$
\int\epsilon\,dV=-\frac{c^2v^2a}{12G\delta}\left(\frac{10}{7}+\frac{5\delta^2}{154}\right).
$$

To see the reduction, axisymmetry gives $(\partial_y f)^2+(\partial_z f)^2=(\partial_\rho f)^2$, so

$$
\int\epsilon\,dV=-\frac{c^2v^2}{16G}\int_{-\infty}^{\infty}\int_0^\infty
\rho\,(\partial_\rho f)^2\,d\rho\,dx.
$$

With $X=x/a$, $R=\rho/b$, and polar coordinates $(X,R)=(q\cos\theta,q\sin\theta)$ on the half-plane $R\ge0$, the $b$ dependence cancels and the angular integral is $\int_0^\pi\sin^3\theta\,d\theta=4/3$. For the quintic transition, $\int_{-1/2}^{1/2}(1+\delta s)^2[F'(s)]^2ds=10/7+5\delta^2/154$. This gives the expression above.

Notably, the integral is independent of the radial semiaxis $b$ for this particular profile and is proportional to axial semiaxis $a$. Halving $a$ at fixed $b,\delta,v$ halves this slice integral; changing $b$ alone does not change it. This is a result about this ansatz, not a universal shape-optimization law. The reproducible calculation is [`scripts/estimate_saucer_bubble_source.py`](../scripts/estimate_saucer_bubble_source.py). This is the slice integral of Eulerian energy density for the prescribed shift metric, not an ADM mass, full stress-energy audit, or demonstrated energy budget. The stress tensor includes pressures and momentum flux, and the integral does not show that any quantum state can source the metric.

The metric also has an important interpretive limit: when $v(t)$ is prescribed, the bubble's motion is an input trajectory, not a solved response to a propulsion system. There is no drive actuator or control equation in this ansatz. For superluminal coordinate bubble speed, horizons can prevent the onboard crew from creating or controlling the bubble wall on demand from inside; this is a global causal limitation, not fixed by choosing a saucer-shaped profile. A route planner may integrate a test worldline through this metric, but it cannot label it a controllable vehicle trajectory until a physically consistent formation and control model is supplied.

Most importantly for Astrarium's temporal-navigation premise, $t$ above is a global time function for the regular prescribed-bubble metric: $g^{tt}=-1/c^2<0$ for every value of the prescribed shift, so constant-$t$ slices are spacelike and every future-directed causal worldline advances in $t$. This single-bubble spacetime is globally hyperbolic and contains no closed causal curve, even if the bubble center has superluminal coordinate speed. A traveler can have a coordinate $dx/dt$ that differs greatly from local intuition, but cannot arrive at a lower $t$ along a future-directed timelike path in this metric. The related [compact-shift ADM audit](_static/data/compact-shift-nec-audit.json) independently reports $g^{tt}=-1$, a global time function, and no closed causal curves for its isolated unit-lapse patch; it is a separate metric check, not a calculation of this saucer profile or of the joined route. However, two-bubble constructions with smooth rest-frame transitions have been shown to admit closed timelike geodesics; see Section 4.2. Those use a different global metric, including a non-unit lapse during the frame transition. Superposing two copies of this unit-lapse metric is not enough to reproduce that result. Thus this bubble is a useful one-leg geometry for the saucer craft, but it does **not alone** solve the past-arrival mission.

### 4.2 Two-bubble rest-frame-transition CTC

This is a published mathematical example of a continuous traveler worldline that returns to its past, but it is not a complete A.R.G.O. hull drive. Shoshany and Snodgrass construct a spacetime in which one test traveler follows two distinct compactly supported warp-field regions, changes inertial rest frame through a finite metric transition, and returns to the starting event along a closed timelike geodesic (CTG). The traveler is not teleported: the worldline is continuous, future-directed, and has increasing proper time. But the paper does not make one material bubble persist through both field supports, or specify a saucer hull, its stress, or its coupling to either support. Identifying A.R.G.O. with the test payload remains a mathematical comparison, not a vehicle design.

**Formal source versus physical source.** The paper does calculate curvature tensors for its prescribed two-bubble metric, defines the corresponding effective stress-energy through $G_{\mu\nu}=(8\pi G/c^4)T_{\mu\nu}$, and analyzes weak-energy-condition violations. So the geometry has a formal Einstein-equation source; the unresolved issue is not the absence of an algebraic $T_{\mu\nu}$. What is missing is a physical matter/field action that produces that tensor, plus a formation and control mechanism, stability analysis, and energy accounting. The Astrarium modifications studied below—transverse sidesteps and support fades—also change the metric and require a fresh full Einstein-tensor and stress-energy calculation. The separate one-slice spherical-bubble integral is not that calculation and cannot be presented as the two-bubble CTC's source budget. [Shoshany and Snodgrass](https://arxiv.org/abs/2309.10072)

**The CTG is not a photon trajectory.** In one isolated bubble region, the paper's ADM metric (using $c=1$ units) is

$$
ds^2=-N^2dt^2+\delta_{ij}(dx^i-\beta^i dt)(dx^j-\beta^jdt),
$$

For a purely $z$-directed shift and ray, the null condition gives the local slopes $dz/dt=\beta^z\pm N$; that algebraic condition alone does not show the ray remains on the axis or solves the geodesic equation. A transverse sidestep requires the full spatial shift and ray components.

This shortcut applies only within that ADM patch. The second bubble is defined in a boosted frame and transformed into the first frame, and the global metric joins the two compact supports; there one must use the complete $g_{\mu\nu}$ and integrate

$$
\frac{dx^\mu}{d\lambda}=k^\mu,\qquad
\frac{dk^\mu}{d\lambda}=-\Gamma^\mu{}_{\alpha\beta}k^\alpha k^\beta,\qquad
g_{\mu\nu}k^\mu k^\nu=0,
$$

with a future time orientation and source-to-witness boundary conditions. The massive CTG's tangent is timelike, with $g_{\mu\nu}u^\mu u^\nu=-1$ in these units, so its sampled coordinates cannot be relabeled as a photon ray. Astrarium's current `solve_two_bubble_encounter.py` explicitly does not instantiate the full modified $3+1$ metric or propagate photons; therefore it establishes neither a null connection to the selected historical event nor a visible A.R.G.O. signal.

#### Route-specific speed and one-slice source diagnostic

The example's quoted $V=2.353125$ is the **average** first-bubble center speed in the departure frame, not its peak. In the paper's explicit profile, $t_1=T_1/2$ and $k_1=(\alpha+2)U/T_1$, so at the end of the first acceleration bump,

$$
\dot Z(t_1)=k_1t_1=\frac{(\alpha+2)U}{2}=4.5c
\quad (U=0.75,\ \alpha=10).
$$

This is a coordinate speed of the warp-center shift profile, not the local speed of A.R.G.O.'s timelike payload. It is a more appropriate slice input for a source-scale screen than the average $V$.

For the paper's compact spherical profile, write $f(r)=1-q^{(-1)}((r-r_1)/(r_2-r_1))$, where $q(u)=140u^3(1-u)^3$ on $0\le u\le1$. On a constant-speed, unit-lapse slice with a flat spatial metric and shift $\boldsymbol\beta=(0,0,\beta f)$, the Eulerian density is

$$
\epsilon=-\frac{c^4\beta^2}{32\pi G}\left[|\nabla f|^2-(\partial_zf)^2\right],\qquad
\int\epsilon\,dV=-\frac{c^4\beta^2}{12G}\int_{r_1}^{r_2}r^2[f'(r)]^2dr.
$$

The reproducible radial-profile calculation is [`scripts/estimate_spherical_bubble_source.py`](../scripts/estimate_spherical_bubble_source.py). Taking $r_1=5$ m to contain the 3.766 m visible-envelope proxy and $r_2=1$ km from the paper's example gives a 995 m wall. At the profile's $4.5c$ peak shift, this one-slice diagnostic yields $|\epsilon|_{\max}=1.18\times10^{38}\,\mathrm{J\,m^{-3}}$ and $\int\epsilon dV=-9.01\times10^{46}$ J. Substituting the $2.353c$ average into the same slice formula would give $-2.46\times10^{46}$ J, smaller by a factor of 3.66 because the density is quadratic in shift speed. The inner radius only contains the visible drawing envelope; the buried compartment remains unmeasured.

The outer radius creates a tradeoff: a thinner wall raises the local peak, while an excessively thick wall increases the volume carrying negative density. Let $w=r_2-r_1$ and $J_n=\int_0^1u^nq(u)^2du$. Then

$$
\int_{r_1}^{r_2}r^2[f'(r)]^2dr=\frac{J_0r_1^2}{w}+2J_1r_1+J_2w,
\quad (J_0,J_1,J_2)\simeq(1.63170,0.815851,0.435120).
$$

For fixed $r_1$, this slice integral is minimized at $w=r_1\sqrt{J_0/J_2}$, or $r_2\simeq2.9366r_1$. At $r_1=5$ m and $4.5c$, that minimum is at $r_2=14.68$ m and has $|\int\epsilon dV|=3.39\times10^{45}$ J, but its peak density is $1.24\times10^{42}\,\mathrm{J\,m^{-3}}$. The 1 km support has a 26.6-times larger integrated magnitude and a peak about 10,600 times lower. This is only a mathematical optimum for one slice's integrated Eulerian density; a smaller support may fail compact-support separation or other route constraints.

<iframe src="./_static/spherical-bubble-source.html" title="Interactive compact spherical bubble source-profile tradeoff" loading="lazy" width="100%" height="850" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

These values are **not** the source budget of the time machine. They apply to one constant-speed, unit-lapse spherical bubble slice. The actual CTC includes acceleration and a non-unit-lapse transition, a second bubble, and their combined stress tensor; those terms can change the density and its integral. The slice integral is neither ADM mass nor a lower bound on total energy. It quantifies how extreme this selected compact profile is without claiming to solve its complete source dynamics.

### A.R.G.O. reference vehicle and concept geometry

The supplied A.R.G.O. concept rendering shows a roughly 14 ft (4.267 m) diameter trampoline/projection dome, a 23.7 ft (7.224 m) outside diameter across the planted berm and solar-panel footprint, a 7 ft (2.134 m) above-ground height, and a berm approximately 3 ft (0.914 m) high. It also depicts an underground equipment/storage volume, but gives no below-ground depth or footprint. These are visual concept dimensions, not a surveyed engineering drawing; they constrain a first envelope model, not mass, material strength, or field-source geometry.

```{figure} ./_static/images/argo-aluminet-canopy.png
:width: 760px
:alt: A.R.G.O. concept with a reflective mesh Aluminet layer over the observatory dome, with solar panels and the entrance left clear.

Updated concept illustration showing the requested Aluminet canopy as a distinct outer shade layer. The mesh is shown over the dome while the entrance and solar-panel faces remain clear. This is an architectural visualization, not a construction drawing or evidence of measured thermal or electromagnetic performance.
```

| Rendering dimension | SI value | What it constrains |
|---|---:|---|
| Outer footprint diameter | 7.224 m | Maximum visible radial extent of the surface installation; not necessarily the moving hull |
| Trampoline/dome diameter | 4.267 m | Upper occupied/projection volume diameter |
| Above-ground height | 2.134 m | Visible vertical envelope above local ground |
| Berm height | 0.914 m | Terrain/array elevation around the perimeter |
| Underground compartment | Unspecified | Extends the occupied envelope and may dominate mass; cannot be bounded from this rendering |

For a preliminary *visible-envelope* curvature screen only, set the hull radial scale to $L_r=3.612\,\mathrm m$ (half the outer footprint diameter) and the vertical scale to $L_z=2.134\,\mathrm m$. Those scales are deliberately conservative for the visible installation, but the buried room means the full ship envelope is unknown. The centerline-to-hull test must therefore use a measured three-dimensional envelope, including hatch, legs, supports, buried structure, and clearance, before it can pass. The bubble's passenger region must contain that full envelope plus a specified clearance; the metric wall must lie outside it. Solar panels and berm are ordinary power/site infrastructure and do not supply a temporal-drive stress-energy tensor.

The rendering labels each flexible panel as 300 W and 58.3 by 27.6 in (1.481 by 0.701 m). A rough radial tiling of the annulus, excluding the stated entrance gap and allowing no allowance for spacing or shading, suggests on the order of 20 panels or 6 kW nameplate. This is only a layout-scale estimate: exact panel count, orientation, shading, storage, and duty cycle are absent. Even a verified electrical budget would constrain conventional subsystems; it would not establish the energy source or feasibility of the spacetime metric.

The A.R.G.O. exterior will be covered by an Aluminet canopy: a reflective, knitted shade layer supported outside the dome and shell. Commercial Aluminet products are metalized HDPE knit with open mesh, and are sold in multiple shade densities; the specific grade, color, coverage, and measured optical properties remain design inputs. [Product construction and shade options](https://www.ecologictechnologiesinc.com/shade_cloth_films_screens_greenhouse_shade_cloth_aluminet.html), [Aluminet specification sheet](https://www.hummert.com/content/files/pdf/496-497.pdf). The first-pass installation should stand off from the shell to preserve an air gap and be divided into removable or retractable panels around the projection aperture, entrance, rear hatch, vents, sensors, antennas, and solar-panel faces. The panels should not shade the photovoltaic surfaces in their deployed operating configuration; the edge treatment and support frame must also preserve egress and drainage. These interface details need a site drawing and an installed thermal test.

Aluminet is the ship's outer shade/thermal-control layer, not its Faraday cage. Because standard Aluminet is an open knit rather than an electrically continuous metal skin, it cannot be assumed to provide enclosure shielding; this is an engineering inference from its stated construction, and any EMC benefit would require testing in the actual installed configuration. The inner conductive enclosure and its bonded seams, penetrations, and shielding tests remain specified below. Neither layer is credited with ionizing-radiation protection or any temporal-drive effect.

### Crew enclosure and participant apparel

The A.R.G.O. concept includes a conductive Faraday enclosure around the occupied cabin and sensitive electronics. Its design target is electromagnetic compatibility and electrostatic-discharge control: a continuous conductive skin, electrically bonded seams and hatch, and filtered or shielded penetrations for power, data, ventilation, and antennas. The projection dome, entrance, rear hatch, and service openings interrupt a simple conductive shell; transparent conductive coatings or screened apertures would need measured performance and must be reconciled with the optical projection and radio links. The enclosure specification should state frequency bands and attenuation in dB, then verify them with an installed-system shielding-effectiveness test. NASA spacecraft practice likewise places sensitive electronics in conductive enclosures and treats exposed dielectric surfaces and bonding as part of the design. [NASA preferred practice for spacecraft electrostatic-discharge control](https://extapps.ksc.nasa.gov/Reliability/Documents/Preferred_Practices/1244.pdf)

Define the cage's performance as a frequency-dependent test result, not a material label. For field amplitude, report electric-field shielding effectiveness

$$
SE_E(f)=20\log_{10}\!\left(\frac{E_{\rm ref}(f)}{E_{\rm in}(f)}\right)\;\mathrm{dB},
$$

with the reference measurement taken in the same test geometry without the enclosure. Measure magnetic-field attenuation separately where near-field or low-frequency sources matter; one scalar “Faraday cage” rating cannot cover electric and magnetic coupling in every regime. Specify source polarization and distance, frequency sweep, interior probe locations, door/hatch state, and the as-operated state of ventilation, optical windows, power/data feedthroughs, and antennas. Publish the minimum attenuation over each declared band and configuration. Until bands and required thresholds are selected and the assembled system is measured, the design has no demonstrated shielding effectiveness. Any external radio link must use an engineered feedthrough or antenna arrangement and be included in the same configuration record.

A Faraday enclosure is not a general-purpose space-radiation or temporal-drive shield. It can reduce electric-field and radio-frequency coupling when its openings and bonds are engineered for the frequencies of interest; it does not stop high-energy ionizing particles merely because the wall is conductive. NASA distinguishes solar-particle shielding from the harder galactic-cosmic-ray problem, where energetic particles can generate secondary radiation in spacecraft walls and shielding must be evaluated by material, areal density, spectrum, and dose. The enclosure does not modify the spacetime metric or protect against curvature or tidal forces. [NASA on space-radiation protection](https://www.nasa.gov/science-research/heliophysics/real-martians-how-to-protect-astronauts-from-space-radiation-on-mars/)

Participants are shown wearing reflective orange emergency ponchos as A.R.G.O. mission apparel. This illustration is a concept image, not a photograph of an actual crew or a safety test. A lightweight poncho may serve as ordinary emergency clothing, but it is not a pressure suit, oxygen supply, fire-protection system, radiation shield, or substitute for a tested cabin shelter. Do not count it toward Faraday-cage attenuation or crew dose reduction.

```{figure} ./_static/images/argo-crew-ponchos.png
:width: 760px
:alt: Adults and children in orange and silver reflective emergency ponchos beneath the star projection inside the A.R.G.O. dome.

Concept illustration of adults and children in A.R.G.O. participant ponchos. The image shows the proposed look of the crew apparel; it makes no claim about NASA manufacture, flight qualification, or protective performance.
```

The separate oblate, unit-lapse source calculation later in this note is not a model of the rendering. Substituting $a=2.134\,\mathrm m$ and $b=3.612\,\mathrm m$ into that ansatz would be a convenient dimensional sensitivity check, but the pictured dome-plus-berm-plus-buried-volume is neither that profile nor the two-bubble non-unit-lapse metric. Its slice integral cannot be interpreted as A.R.G.O.'s mass, required energy, or drive budget. A source calculation for this design first needs an explicit spacetime metric and source tensor, then a defined mapping from the built hull and field wall into that metric.

For a useful finite-ship calculation, the next design inputs are: (i) the full hull and buried-volume CAD envelope and its center of mass; (ii) mass, inertia tensor, materials, joints, and allowable acceleration/tidal loads; (iii) bubble passenger-region dimensions, wall thickness, and their orientation relative to the hull; and (iv) the metric and stress-energy tensor that couple the field to the hull. Until these are supplied, the rendering yields scale constraints for collision and tidal screens, but no numerical pass/fail result for a real craft.

#### The Earth departure boundary

The rendering places A.R.G.O. partly below grade and surrounds it with a planted berm and solar panels. A time-travel route cannot begin at an abstract point above that drawing: its departure state must identify what physically leaves the ground. There are two distinct vehicle definitions. In the **whole-installation** case, the dome, buried compartment, berm, panels, and any soil or foundation carried inside the field all belong to the moving system; their mass and full envelope must be included. In the **detachable-craft** case, a defined hull separates from a stationary site, and the model must include the detachment, ground clearance, and any structures or utilities left behind. The concept image specifies neither boundary, and it depicts no lift, thrust, or release mechanism. A solver that starts A.R.G.O. already clear of terrain has skipped a required continuous segment of the mission.

As a conventional-gravity reference only, raising a mass $M$ from Earth's surface to infinity requires Newtonian potential-energy change

$$
\Delta E_{\rm grav}=\frac{GM_\oplus M}{R_\oplus},
\qquad v_{\rm esc}=\sqrt{\frac{2GM_\oplus}{R_\oplus}},
$$

or about $6.3\times10^7\,\mathrm{J\,kg^{-1}}$ and $11.2\,\mathrm{km\,s^{-1}}$ for Earth, using NASA's Earth mass-parameter, radius, and escape-speed values. These are idealized surface-to-infinity scales: they omit rotation, atmosphere, finite launch losses, terrain release, and any field coupling. They are not an estimate of A.R.G.O.'s launch energy because its moving mass and departure mechanism are unknown, and they are not a warp/CTC energy budget. If the temporal metric is supposed to alter the support force or carry Earth material with the craft, that interaction must be stated in the metric and source model rather than silently replacing the launch segment.

For the notebook's separate $100\,\mathrm{km}$-altitude scenario, the ideal radial potential increase is smaller but still substantial:

$$
\frac{\Delta E_{100}}{M}=\mu_\oplus\!\left(\frac{1}{R_\oplus}-\frac{1}{R_\oplus+100\,\mathrm{km}}\right)
\simeq9.6685\times10^5\,\mathrm{J\,kg^{-1}},\qquad
v_{\rm launch,min}=\sqrt{2\Delta E_{100}/M}\simeq1.391\,\mathrm{km\,s^{-1}}.
$$

The corresponding ideal launch impulse is $Mv_{\rm launch,min}$, or $1.391\,\mathrm{MN\,s}$ per tonne; the potential-energy increase is $0.967\,\mathrm{GJ}$ per tonne. These figures describe a ballistic radial climb from rest relative to the idealized Earth frame, reaching 100 km with zero radial speed. They omit atmosphere and drag, Earth's rotation, the installation's structural response, and propulsion losses; the actual whole-installation mass is unknown. They provide a scale for a possible continuous launch segment, not a demonstrated lift system or CTC entry condition. The loop must be translated to the above-surface event and its initial four-velocity matched to the launch endpoint; the current center-origin CTG does neither.

There is a second, independent entry condition: a surface site has eastward velocity in the Earth-center frame. In the spherical-Earth approximation, $v_{\rm rot}=0.465\cos\phi\,\mathrm{km\,s^{-1}}$, where $\phi$ is latitude. At a Bethlehem-latitude proxy, $\phi=31.7^\circ$, this is about $0.396\,\mathrm{km\,s^{-1}}$; the equatorial upper bound is $0.465\,\mathrm{km\,s^{-1}}$. If the selected CTC tangent requires zero spatial velocity in that frame, cancelling the rotational velocity costs a local Newtonian impulse $M v_{\rm rot}$ and kinetic-energy scale $M v_{\rm rot}^2/2$: about $0.396\,\mathrm{kN\,s\,kg^{-1}}$ and $78.3\,\mathrm{kJ\,kg^{-1}}$ at the proxy latitude (396 kN·s and 78.3 MJ per tonne), rising to $0.465\,\mathrm{kN\,s\,kg^{-1}}$ and $108\,\mathrm{kJ\,kg^{-1}}$ at the equator. These are conditional frame-matching scales, not a required extra energy if the CTC tangent is instead chosen to match the launch velocity. In general the launch must supply $\Delta\mathbf v=\mathbf v_{\rm CTC}-\mathbf v_{\rm launch}$ at the same event; a relativistic design must match four-velocity and four-momentum, not just these Newtonian estimates. Longitude, epoch, the actual departure site, and the translated CTC tangent are unspecified, so this does not yet define a launch trajectory.

The mission initial condition must therefore give the complete departure event, the vehicle-versus-site boundary, the mass and center-of-mass state, clearance from terrain and atmosphere, and the outgoing four-velocity. Only after the hull world-tube is disjoint from the ground and stationary site can the exterior route and collision screening be initialized. This is also necessary to distinguish “A.R.G.O. will appear in an ancient sky” from a simulation that has merely assigned it an ancient coordinate.

### Conditional extension: from a test traveler to a finite ship

The published compact profile distinguishes the inner passenger-region radius $r_1$ from the outer support radius $r_2$, with $r_2>r_1$. If $\mathcal H(\tau)$ is the finite hull in the bubble-centered orthonormal rest space, define its required radius as $R_H=\sup_{\tau,\,p\in\mathcal H(\tau)}|\mathbf X_p(\tau)|$. A necessary geometric containment condition is

$$
R_H+m\le r_1<r_2,
$$

where $m$ is a declared hull-to-wall clearance. The outer radius is not a free visualization scale: in the paper's transition profile $N=1-b(t)(z-Z)s(r)$, $t_2=T_2-u\gamma_u r_2$, $T_1=\omega T_2$, and $0\le s\le1$. In units $c=1$, the bump $q(x)=140x^3(1-x)^3$ has maximum $35/16$, while $\lambda\le\gamma_u=(1-u^2)^{-1/2}$. Hence a conservative bound is

$$
0\le b(t)\le b_{\max}\equiv\frac{u\gamma_u^2(35/16)}{t_2-T_1},\qquad N\ge1-b_{\max}r_2.
$$

Hull containment is only the material-survival condition; it does not make the ship visible. For the physical-ship sighting branch, let $\mathcal W_H$ be the complete hull worldtube, including any transparent dome, emissive panels, and occulting structure, and let $W$ be an event on the actual witness worldline. The apparent ship is determined by the past light cone of $W$: integrate future-directed null geodesics backward from the witness tetrad until they intersect $\mathcal W_H$. A valid visual sighting requires at least one such intersection on an optically emitting or illuminated part of the hull, or a measurable occultation of a background source, with a finite transfer solution along the whole ray. The apparent boundary is formed by rays tangent to the projected opaque hull boundary; the measured sky direction and angular outline must be calculated in the witness's orthonormal frame. For a small source at range $D$, the angular diameter is approximately $\theta\simeq L_\perp/D$, where $L_\perp$ is the hull's projected transverse size; near the craft or in a strongly lensed geometry, use the full ray bundle instead. A hull worldtube that misses the witness's past light cone is not seen, however correct its coordinate-time label may be. Conversely, seeing the hull does not establish a safe passage: independently verify that the finite worldtube avoids Earth, terrain, atmosphere, the witness, and all other modeled bodies, except for explicitly intended contact.

As a size-only illustration, take the drawing's 7.22 m outer diameter as a circular transverse hull width and use $\theta=2\arctan[L_\perp/(2D)]$. The apparent diameters are about $24.8$ arcminutes at 1 km, $2.48$ arcminutes at 10 km, and $14.9$ arcseconds at 100 km. These values assume a broadside view in flat space; orientation, the buried portion, lensing, and the unresolved true outer dimensions all change them. They are not sighting predictions: the book has no candidate arrival path, witness range, calibrated radiance, background scene, or night-sky detection threshold. In particular, apparent angular size alone cannot show that the physical A.R.G.O. would be bright enough to be reported.

The observer's up direction is a separate check from a successful ray intersection. At reception, use the local sky tetrad and test that the apparent direction lies above the horizon and outside terrain or building occlusion. For a multi-witness report, repeat the past-light-cone intersection and visibility calculation for each worldline; one observer's ray and apparent silhouette cannot stand in for all witnesses. This material-hull construction is distinct from the home-based photon-guide branch, in which the beacon itself—not a surface of the ship—must lie on the witness's past light cone.

Therefore $b_{\max}r_2<1$ is sufficient (not necessary) for positive lapse throughout this spherical support. Substituting $t_2-T_1=(1-\omega)T_2-u\gamma_u r_2$ gives the conservative parameter interval

$$
R_H+m\le r_1<r_2<\frac{(1-\omega)T_2}{u\gamma_u^2(35/16)+u\gamma_u}.
$$

This is only a profile-level regularity/containment screen; it does not prove the stress-energy is realizable, that the CTC closes through a target event, or that the hull is safe. For scale, the reference drawing's outer installation radius is 3.612 m if the entire surface installation travels. Choosing $r_1=10$ m would contain that visible radial scale with 6.388 m of nominal margin, but the drawing leaves the underground extent and grade datum unresolved, so this does not establish full containment. The paper's plotted $r_2=1$ km is an example support scale, not a prescribed A.R.G.O. design. Every return-bubble quantity must be checked in its hatted frame as well. The source also notes that its explicit CTC does not lie inside the generic globally flat finite passenger cylinder used in its broader rest-frame-transition discussion; thus one cannot infer zero hull tides for the complete loop merely from an inner-radius label. Curvature must be evaluated along the actual CTC and across the finite hull. [Source metric and parameter definitions](https://arxiv.org/html/2309.10072v3).

The published CTG is a centerline for a test traveler in a prescribed metric. To ask whether the rendered A.R.G.O. can follow it, promote that centerline to the center of a finite occupied world-tube. Let $u^\mu=dx^\mu/d\tau$ be the centerline four-velocity and let $\xi^\mu$ be a small separation to a neighboring freely falling point on the hull, expressed in a Fermi-transported local frame. In the small-body, geodesic approximation, relative displacement obeys geodesic deviation,

$$
\frac{D^2\xi^\mu}{D\tau^2}=-R^\mu{}_{\nu\alpha\beta}u^\nu\xi^\alpha u^\beta.
$$

This provides a first physical screen the point-particle result does not: the curvature along the centerline produces differential acceleration across the ship. In a local orthonormal frame, a useful order scale is

$$
a_{\rm tidal}\sim c^2\,\|R_{\hat 0\hat i\hat 0\hat j}\|\,L,
$$

where $L$ is the relevant hull dimension and the curvature norm is evaluated in the ship's frame. A candidate trajectory must report the maximum tidal tensor eigenvalue, hull extent and orientation, and compare the resulting differential acceleration with declared crew and structure limits. It must also check that the entire hull world-tube—not only its centerline—remains inside the passenger region and avoids the finite-support field walls and the second bubble's support. The paper's geodesic alone supplies none of these values.

This is only a test-body extension, not a self-sourced ship solution. Its validity requires the craft's stress-energy and gravitational backreaction to be negligible for the prescribed metric, the curvature to vary smoothly over the hull scale ($L^2\|R\|\ll1$), and non-gravitational forces to be either negligible or explicitly modeled. A small compactness estimate $2GM_{\rm ship}/(c^2L)\ll1$ is a useful necessary screen in a weakly curved exterior, but it does not bound backreaction on a chronology horizon or prove that the bubble field can carry the hull. Geodesic deviation treats neighboring freely falling test points; it is not a rigid-body or materials model. A physical hull calculation must solve for internal stress and deformation under the tidal field, maintain stress-energy conservation, and include any propulsion or field-wall forces. If these effects cannot be treated as small, one must solve a coupled metric, source, and finite-body problem. The published two-bubble construction is therefore a geometry in which a test traveler can follow a CTG, not a design for a single saucer that generates its own time machine. [Shoshany and Snodgrass](https://arxiv.org/abs/2309.10072)

**A closed centerline also needs attitude-state closure.** Choose a spatial triad $e_{(i)}^\mu$ attached to the hull, orthogonal to its four-velocity $u^\mu$ and orthonormal in the ship frame. A nonrotating carried triad follows Fermi–Walker transport; with $a^\mu=u^\nu\nabla_\nu u^\mu$ and $c=1$,

$$
u_\nu e_{(i)}^\nu=0,\qquad
e_{(i)\nu}e_{(j)}^\nu=\delta_{ij},\qquad
u^\nu\nabla_\nu e_{(i)}^\mu
=\left(u^\mu a_\nu-a^\mu u_\nu\right)e_{(i)}^\nu.
$$

For a geodesic centerline, this reduces to parallel transport. If the trajectory returns to its starting event and four-velocity after proper time $\mathcal T$, compare the returned axes with the initial axes using $H_{ij}=e_{(i)\mu}(0)e_{(j)}^\mu(\mathcal T)$. This spatial holonomy is determined by the full loop geometry; a matching center position and tangent do not determine it. A one-valued finite vehicle needs its material orientation and internal state to close as well, up to any exact symmetry of its shape, or an explicitly modeled attitude-control torque must cancel the holonomy. The corresponding rotational work, angular momentum exchange, and stress must enter the ship's state and conservation ledger. No value of $H_{ij}$ can be calculated from the current 1+1 centerline or prescribed transverse plot, so attitude closure remains open alongside hull tides and collision clearance ([Maluf & Faria, 2008](https://arxiv.org/abs/0804.2502)).

### Conditional extension: from a trajectory to an observed sighting

A craft crossing a historical event is not yet a predicted sighting. Let $x^\mu_{\rm em}$ be a candidate emission or scattering event on the ship's hull world-tube, and let $O^\mu(\tau_o)$ be a witness worldline. A visible encounter requires a future-directed null geodesic $k^\mu(\lambda)$ of the same spacetime to connect those events:

$$
\frac{dx_\gamma^\mu}{d\lambda}=k^\mu,\qquad
k^\nu\nabla_\nu k^\mu=0,\qquad
g_{\mu\nu}k^\mu k^\nu=0,\qquad
x_\gamma^\mu(\lambda_e)=x_{\rm em}^\mu,\quad
x_\gamma^\mu(\lambda_o)=O^\mu(\tau_o).
$$

The measured frequency is proportional to $-u_\mu k^\mu$ at each endpoint, where $u^\mu_{\rm em}$ is the local emitting-surface four-velocity and $u^\mu_{\rm obs}$ is the observer four-velocity. The predicted redshift is

$$
1+z=\frac{(-u_{{\rm em}\,\mu} k^\mu)_{\rm emission}}{(-u_{{\rm obs}\,\mu} k^\mu)_{\rm observation}}.
$$

The observer's local tetrad then gives the apparent direction and angular track. A brightness prediction additionally needs a stated emission or reflection law, craft orientation and occultation geometry, and propagation through any field wall. A chronology-violating metric may admit more than one null-geodesic branch between an emitter and observer; the solver must enumerate branches within its domain and distinguish multiple optical paths from multiple craft. This makes the sighting constraint a boundary-value problem for the ship world-tube, witness worldline, and photon null geodesics in one declared metric. A plotted craft marker at an ancient coordinate time does not establish that its photons reach a witness there. For the Bethlehem scenario, the observer coordinates and historical event time remain unconstrained inputs; for a modern UFO report, timestamp, observer state, angular measurements, and source provenance must be supplied by the record.

### One source viewed from multiple places

Before solving a moving light path, a useful snapshot model is a point emitter at altitude $h$ over a spherical Earth of radius $R_\oplus=6{,}371$ km, NASA's volumetric mean-radius value ([NASA Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html)). Put the emitter at radius $r_e=R_\oplus+h$, and put each observer at signed surface-arc distance $s_i$ from its subpoint, with central angle $\delta_i=s_i/R_\oplus$. The flat-space slant range is

$$
d_i=\sqrt{r_e^2+R_\oplus^2-2r_eR_\oplus\cos\delta_i}.
$$

The local elevation above the geometric horizon and the angle from the emitter's downward (nadir) axis are

$$
e_i=\operatorname{atan2}\!\left(r_e\cos\delta_i-R_\oplus,\ r_e|\sin\delta_i|\right),\qquad
\theta_i=\arccos\!\left(\frac{r_e-R_\oplus\cos\delta_i}{d_i}\right).
$$

For a downward uniform cone of half-angle $\alpha$, observer $i$ is illuminated in this toy model only if $e_i>0$ and $\theta_i\le\alpha$. Inside the cone, $F_i=P/(\Omega d_i^2)$, with $\Omega=2\pi(1-\cos\alpha)$; the predicted AB magnitude follows from $f_{\nu,i}=F_i/\Delta\nu$. The calculator uses these spherical sight lines, reports each observer's elevation, light-travel time, brightness, and photon flux, and gives the angle between their two lines of sight. It adds an explicit smooth route for Observer B: with $u=\mathrm{clamp}(t/T,0,1)$, the position is $s_B(t)=s_0+(s_1-s_0)(3u^2-2u^3)$ for the travel interval, followed by a pause at $s_1$. A source-speed control now moves the emitter at constant speed along a great-circle track at fixed altitude. At every reception event the calculator iterates the flat-space retarded-time relation using both source and witness positions; setting source speed to zero recovers $t_{\mathrm{emit}}=t_{\mathrm{receive}}-d(t_{\mathrm{receive}})/c$. The signed sky angle from zenith is $\chi_B(t)=\operatorname{atan2}(-r_e\sin\delta_B, r_e\cos\delta_B-R_\oplus)$ using the retarded source position. Emitter energy is $E=P\Delta t$. This gives a continuous local geometric track and a simple light-time delay, not a temporal-drive solution. Terrain, refraction, Earth rotation during the signal, gravity, source acceleration, source recoil, and a resolved/lensed craft shape remain outside this toy model.

The stationary-source setting is the baseline, and the speed slider adds only a constant-speed source moving along the spherical surface's great-circle direction at fixed altitude. For any moving source, the flat-space last-leg calculation must solve the implicit retarded-time equation

$$
c(t_r-t_e)=\left\|\mathbf x_s(t_e)-\mathbf x_w(t_r)\right\|,
\qquad
\mathbf n_{\rm sky}(t_r)=\frac{\mathbf x_s(t_e)-\mathbf x_w(t_r)}{\left\|\mathbf x_s(t_e)-\mathbf x_w(t_r)\right\|},
$$

Here $t_e$ is the source emission time, $t_r$ the witness reception time, and $\mathbf x_s,\mathbf x_w$ are their positions in the same declared frame. The witness sees the source at $\mathbf x_s(t_e)$, not at its simultaneous position $\mathbf x_s(t_r)$. The calculator solves this equation iteratively for its constant-speed source option.

For the special-relativistic endpoint frequency shift, let $\mathbf n$ point **from source to witness** along the photon direction, and express both endpoint velocities in the same inertial frame. Then

$$
\frac{\nu_r}{\nu_e}=\frac{\gamma_w\left(1-\mathbf n\cdot\mathbf v_w/c\right)}{\gamma_s\left(1-\mathbf n\cdot\mathbf v_s/c\right)},
\qquad
\lambda_r=\lambda_e\frac{\nu_e}{\nu_r},
\qquad
\gamma_s=\left(1-|\mathbf v_s|^2/c^2\right)^{-1/2},
\quad
\gamma_w=\left(1-|\mathbf v_w|^2/c^2\right)^{-1/2}.
$$

The cone is defined in the emitter's instantaneous rest frame. To test whether the ray lies inside its nadir cone, transform the lab-frame photon direction into that frame:

$$
\boldsymbol\beta_s=\mathbf v_s/c,
\qquad
\mathbf n'_s=\frac{\mathbf n+\left[\frac{\gamma_s-1}{|\boldsymbol\beta_s|^2}(\boldsymbol\beta_s\cdot\mathbf n)-\gamma_s\right]\boldsymbol\beta_s}{\gamma_s(1-\boldsymbol\beta_s\cdot\mathbf n)},
\qquad
\cos\theta'_s=-\mathbf n'_s\cdot\hat{\mathbf r}_s,
$$

where $\hat{\mathbf r}_s$ is the outward radial unit vector at the source, so $-\hat{\mathbf r}_s$ is local nadir. At zero source speed, use the continuous limit $\mathbf n'_s=\mathbf n$. The interactive applies this special-relativistic aberration to its beam-inclusion check. Its flux and photon-count estimate still omits relativistic beaming; that is a separate radiometry correction.

The widget applies the endpoint Doppler factor to its 550 nm reference wavelength. Its flux and photon-count estimate remains a static inverse-square, unshifted, non-beamed scale model. For the current controls, the source's physical speed is at most $101.6\,\mathrm{m\,s^{-1}}$ (100 m/s ground-track rate at 100 km altitude), and Observer B's smoothstep speed is at most $833.4\,\mathrm{m\,s^{-1}}$ (200 km in 0.1 h). Bounding the two endpoint directions independently in the Doppler equation gives $0.99999688<\nu_r/\nu_e<1.00000312$; a 550 nm reference therefore shifts by less than 0.00172 nm. For the flat emitted continuum in this low-speed range, the corresponding omitted band/beaming correction is of order $10^{-5}$ in flux, well below the displayed 0.01 mag precision. This bound does not protect the binary in/out result near the hard top-hat cone edge, and it must not be extrapolated to faster motion. Gravitational frequency shifts belong to the unsolved temporal metric calculation. A real source worldline must also place the emitting surface inside its own beam and satisfy the source's energy and recoil budget. In curved spacetime, replace the Euclidean light-time equation with a null-geodesic boundary-value solve between the source world-tube and the witness world-tube; multiple null branches may produce multiple images. The widget still cannot certify where A.R.G.O.'s finite hull would appear.

For one example, a 1 W emitter 10 km above Earth's surface, with a 30-degree beam, illuminates the subpoint observer and a second observer 5 km along the surface. Their predicted elevations are 90.00 and 63.39 degrees, their AB magnitudes are about -1.29 and -1.05, and their sightlines differ by 26.56 degrees; the ground footprint radius is about 5.78 km. These numbers follow from the chosen inputs. They do not recover the Magi's viewpoints, which the narrative does not locate. In the default route, Observer B moves smoothly 5 km in one hour and then pauses. The predicted direction changes from overhead to 26.56 degrees to one side; it is stationary during the pause. The slider lets readers explore the full track and see when a two-hour, 1 W pulse reaches the moving observer. This nearby geometry explains how perspective can change a sighting, but it is not the historical Star's trajectory: the story does not provide witness positions or timed angular measurements. At a distance of one light-year, the same 5 km baseline produces only about $1.1\\times10^{-7}$ arcseconds of parallax. The calculation also does not make a nearby source impersonate a distant one without a specified optical channel.

<iframe src="./_static/multi-witness-view-geometry.html" title="Interactive spherical-Earth geometry for two witnesses viewing a stationary or constant-speed source" loading="lazy" width="100%" height="1400" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

### Join the past exit to the photon event

The local sighting calculator can now be connected to the temporal channel without moving A.R.G.O.'s hull. Let $S$ be the present control event on the ship, $X$ the event where the past optical emitter turns on, and $W_i$ the event where witness $i$ receives a photon. In a flat local frame with stationary source and witness,

$$
t_{W_i}=t_X+\frac{d_i}{c},\qquad
\Delta_{\rm channel}=t_S-t_X=(t_S-t_{W_i})+\frac{d_i}{c}.
$$

Thus the channel must target the **emission event**, earlier than the desired sighting by that witness's light-travel time. For the interactive example, Observer A stands directly below a 10 km-high source, so $d_A=10.000$ km and the photon takes $33.3564\,\mu\mathrm{s}$. Observer B is 5 km along Earth's surface; spherical geometry gives $d_B=11.1821$ km and $37.2995\,\mu\mathrm{s}$. The same emission reaches B $3.9430\,\mu\mathrm{s}$ after it reaches A. If a scenario places A's reception at an event 2,030.9644 years before the present control event, the required mouth-to-source offset is 2,030.9644 years plus 33.3564 microseconds for A in this local approximation. The extra delay is only $1.057\times10^{-12}$ years, but it fixes the wavefront and which event the navigation solver must hit.

This one source produces different views: in the chosen 1 W, 30-degree-cone example, A and B see AB magnitudes about $-1.29$ and $-1.05$, with 26.56 degrees of angular parallax. Those are computed outputs for an invented test geometry, not measurements of the Star account. A single flash cannot be assigned an independent arrival time for each witness: the emitter must produce one shared source history, and the solver must propagate its null rays to each moving witness world-tube. Motion, atmospheric refraction, terrain, and curvature require the full integration rather than $d_i/c$.

The source is 6,381 km from Earth's center (mean radius plus the assumed 10 km altitude). That local offset is only about $3.3\times10^{-9}$ of the 0.20242-light-year Earth-center displacement used in the earlier inertial-frame scale estimate, but it changes the target from an impossible center collision to a possible above-ground emission event. Its direction cannot be guessed: transform the historical site's Earth-fixed position through the date's Earth orientation and uncertainty model, then add the emitter's local east-north-up offset. The current example supplies a local last-leg photon calculation; it still does not identify the ancient witness location or solve the 3D mouth-to-source path.

### First optical energy budget: a point-source scenario

The historical narrative gives no measured brightness, distance, spectrum, or duration. Keep those as scenario inputs. For a first calculation, use the AB magnitude convention, where the spectral flux density is $f_\nu=3631\,\mathrm{Jy}\,10^{-0.4m_{\rm AB}}$; the zero point is $3.63\times10^{-20}\,\mathrm{erg\,cm^{-2}\,s^{-1}\,Hz^{-1}}$ in STScI documentation ([HST photometry guide](https://hst-docs.stsci.edu/acsdhb/chapter-5-acs-data-analysis/5-1-photometry)). Approximate the visible band as flat in $f_\nu$ from 500 to 600 nm, so

$$
F_{\rm band}\approx f_\nu\,\Delta\nu,\qquad
\Delta\nu=c\left(\frac{1}{500\,\mathrm{nm}}-\frac{1}{600\,\mathrm{nm}}\right).
$$

For an emitter at range $R$, a uniform top-hat cone of half-angle $\alpha$ has solid angle $\Omega=2\pi(1-\cos\alpha)$. Ignoring extinction and redshift, the local emitter must radiate

$$
P_{\rm emit}=F_{\rm band}R^2\Omega,\qquad
E_{\rm emit}=P_{\rm emit}\,\Delta t,\qquad
E_{\rm A.R.G.O.}=\frac{E_{\rm emit}}{\eta},
$$

where $\Delta t$ is the pulse duration and $\eta$ is an assumed end-to-end energy efficiency for the unknown temporal/optical channel. With $m_{\rm AB}=-2$, $R=1$ km, $\alpha=10^\circ$, $\Delta t=10$ s, and $\eta=1\%$, this model gives about 2.2 mW at the past emitter, 22 mJ of visible light, and 2.2 J of ship-side optical energy. The assumed mean photon wavelength is 550 nm, or about $6.1\times10^{15}$ photons per second at the emitter. This is a reproducible scenario, not a measurement of the Star. The $R^2$ cost makes the unknown source distance decisive; beam coverage, spectrum, atmospheric transmission, gravitational/Doppler shifts, and conversion losses must be added for an Earth observation.

The following calculator is retained as a **conditional local-source comparison**, not a result for the lead gravity-only dark-matter endoscope. Its source is assumed to exist at the selected past event; its field-to-light option is a separate hypothesis. The lead mission instead requires A.R.G.O.'s emitted photons to follow a computed null path through one chronology-changing metric, with no local dark-matter light source. The calculator does not solve that path or its redshift and focusing.

<iframe src="./_static/sighting-light-budget.html" title="Conditional local-source optical budget, separate from the lead dark-matter lens model" loading="lazy" width="100%" height="1250" style="border:1px solid #28435d;border-radius:8px" allowfullscreen></iframe>

These extensions define a tractable development sequence: first reproduce the paper's point-particle CTG in its exact prescribed metric; then propagate a finite test-body envelope and tidal tensor; then solve ship-to-observer null-geodesic boundary conditions; only after those pass should an astrophysical encounter or collision screen be attached. None of the later stages should be inferred from success at the preceding stage.

In units $c=1$, each warp region uses the ADM form

$$
ds^2=-N^2dt^2+\delta_{ij}(dx^i-\beta^i dt)(dx^j-\beta^jdt).
$$

The non-unit lapse $N(t,\mathbf x)>0$ is essential to the rest-frame transition: while the shift-supported field fades smoothly, the test geodesic exits into flat space with a changed inertial four-velocity. The return field is defined in a Lorentz-boosted frame. Compact support and a finite spatial sidestep keep the two curved regions disjoint, so their metric perturbations can be joined without assuming negligible field overlap. In the flat interval the traveler can follow a timelike segment back to the original departure event, closing the CTG. The time map $t(\tau)$ is continuous and piecewise differentiable; $\tau$ increases throughout even where $dt/d\tau<0$.

For the idealized symmetric case, let $V=\bar v/c>1$ and $\hat V=\hat{\bar v}/c>1$ be the average warp-bubble speeds in the two respective inertial frames, and let $U=u/c\in(0,1)$ be their relative frame speed. If the first leg lasts coordinate time $T_2$ in frame $S$, the second leg returns to the starting spatial point at

$$
\frac{T_{\rm finish}}{T_2}
=\frac{V+\hat V-U(1+V\hat V)}{\hat V-U}.
$$

The condition for $T_{\rm finish}<0$ is

$$
U>\frac{V+\hat V}{1+V\hat V}.
$$

For equal average speeds $V=\hat V=V_0$, this reduces to $U>2V_0/(1+V_0^2)$. The explicit smooth-profile example in the paper chooses $U=0.75$, an acceleration-profile parameter $\alpha=10$, and a duration ratio $\omega=T_1/T_2=0.95$, which gives

$$
V_0=U\left(1+\frac{\omega}{4}(\alpha-1)\right)=2.353125,
\qquad U_{\rm crit}=\frac{2V_0}{1+V_0^2}\approx0.71992,
\qquad \frac{T_{\rm finish}}{T_2}\approx-0.12267.
$$

Thus this worked construction reaches an event about $0.123T_2$ before departure in the external $S$ time coordinate, then the worldline's flat-space segment proceeds forward to close at $t=0$. The result is a geometric existence proof within the prescribed metric, not an engineering forecast. Both legs have superluminal **average separation speed** in their respective frames; the traveler’s local four-velocity remains timelike. The paper does not provide a known way to generate or control its lapse/shift fields. For the flat-slice, non-unit-lapse metric class, the authors prove WEC violation under stated smoothness, falloff, and non-degeneracy conditions; they also discuss exceptional cases and a lapse-dependent reduction of integrated Eulerian density that lengthens onboard duration. Do not generalize that result to every possible warp metric. A physical source and control system, and backreaction and quantum-field consistency, remain open.

The time-shift condition also imposes a large spatial excursion in this symmetric model. Let the first-leg displacement be $D=V_0cT_2$ in $S$, and define the positive lookback $\Delta=-T_{\rm finish}$. Then

$$
\frac{\Delta}{D/c}=\frac{U(1+V_0^2)-2V_0}{V_0(V_0-U)}<U<1.
$$

Consequently, an idealized return to the *same inertial spatial point* requires an outbound displacement greater than the lookback measured in light-years; for the paper's explicit parameter set the ratio is about 0.05213. This is a coordinate scale from the flat symmetric model, not a Bethlehem route. It underscores that a warp-drive time machine is not a short local maneuver: the return must exploit a large spacelike separation between frame-related legs.

The same flat-background kinematics can be written for a nonzero target displacement. In units $c=1$, with time measured in years and distance in light-years, start at $A=(0,0)$, let the first leg end at $B=(T,VT)$, and let the return leg have average velocity $-V$ in the frame $S'$, which moves at speed $U$ relative to $S$. Frame $S$ is the traveler's departure-comoving inertial frame: the published construction starts the traveler at rest there before the first warp leg. If its endpoint is $C=(t_C,z_C)$ in $S$, Lorentz transforming the return displacement and imposing $\Delta z'=-V\Delta t'$ gives

$$
t_C=\frac{2V-U(1+V^2)}{V-U}\,T+
\frac{VU-1}{V-U}\,z_C.
$$

The same “endpoint is not quite the same place” issue appears in the stationary-mouth comparison, though at a much smaller scale. For the illustrative Earth-center pair already used above (6 BCE October 17 to 2026 October 17), the local Galactic model and Lorentz transform place the ancient Earth-center event about $0.20242$ light-years from the present departure event in the present Earth-rest frame, about $2{,}031$ years earlier. This is the expected accumulated displacement of the solar system relative to Earth's present orbital-rest frame; it is not a 0.2-light-year trip by a person on Earth's surface. Feeding that *magnitude* and the computed epoch interval into the one-axis mouth-clock script, with $\beta_{\max}=0.8$, gives the following prescribed kinematic history:

| Quantity | Flat-exterior estimate |
| --- | ---: |
| Mouth-clock lag | 2,030.9644 yr |
| Exterior duration of mouth history | 10,834.6770 yr |
| Moving-mouth proper duration | 8,803.7126 yr |
| Net endpoint separation from stationary target mouth | 0.20242 ly |
| Maximum excursion from target mouth | 2,759.129 ly |
| Total exterior path length | 5,518.056 ly |
| Peak speed | $0.800021c$ |
| Peak coordinate acceleration | $4.407\times10^{-3}\,\mathrm{m\,s^{-2}}$ |

The extra endpoint adds only about $0.101$ light-years to the excursion's peak over the zero-endpoint version at the same clock lag, but it changes the mission's event matching: the stationary target mouth must lie at the historical target event's inertial-frame position, while the moving mouth returns beside present-day A.R.G.O. The exterior null-time scale between those endpoints is $D/c\approx0.20242$ years, leaving a flat-space chronology margin of about $2{,}030.7620$ years after that null leg. These values come from `estimate_smooth_wormhole_clock_offset.py --lookback-years 2030.964437489177 --beta-max 0.8 --endpoint-displacement-ly 0.20242229139339074`; its $D$ is an endpoint-separation magnitude, so the route axis must be oriented opposite the target-position vector according to the script's sign convention.

This is still not the historical sighting trajectory. The input is an Earth-*center* state and the output mouth curve is one-dimensional; the center is inside the planet, so it is not a safe exit or a visible source. A real reconstruction must replace it with a specified above-surface emitter and moving witness world-tube, include Earth's rotation and the observer's location, solve the 3D mouth path and throat matching, then propagate the emitted photons. The 0.20242-light-year endpoint correction addresses only which inertial-frame event is targeted. It does not remove the thousands-of-light-years mouth excursion, demonstrate that a wormhole can be formed, or establish that the Star account identifies this epoch.

### Vector Earth-center event in the departure rest frame

The collinear estimate above is only a scale sketch: it incorrectly places the Sun's Galactic velocity and Earth's instantaneous orbital velocity on the same line. For a better 6 BCE scenario, `scripts/estimate_earth_target_state_3d.py` uses JPL Horizons geometric state vectors for Earth center relative to Sun center at 6 BCE October 17 (Julian calendar) and 2026 October 17 (TDB), in ICRF axes. Horizons documents vector states and reference-frame choices; the script records the exact epochs and returned states. [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html), [DE440/DE441](https://ssd.jpl.nasa.gov/doc/de440_de441.html)

The solar Galactic velocity uses a 230 km/s circular-speed scenario plus the solar peculiar components $(U,V,W)=(11.1,12.24,7.25)$ km/s, with $U$ toward the Galactic center, and a constant local centripetal acceleration using $R_0=8.2$ kpc. The peculiar-motion estimate is from [Schönrich, Binney, and Dehnen (2010)](https://doi.org/10.1111/j.1365-2966.2010.16253.x). If $\Delta t_G=-L$ and $\Delta\mathbf r_{E/\odot}$ is the Horizons difference between ancient and departure Earth-relative-to-Sun positions, the local inertial approximation is

$$
\Delta\mathbf r_G\simeq\Delta\mathbf r_{E/\odot}-\mathbf v_\odot L+\frac12\mathbf a_G L^2.
$$

The departure frame is boosted by the *vector* instantaneous Earth velocity $\boldsymbol\beta_0=(\mathbf v_\odot+\mathbf v_{E/\odot,0})/c$:

$$
\gamma_0=(1-\beta_0^2)^{-1/2},\qquad\Delta t_S=\gamma_0\left(\Delta t_G-\frac{\boldsymbol\beta_0\cdot\Delta\mathbf r_G}{c}\right),\qquad
\Delta\mathbf r_S=\Delta\mathbf r_G+\left[\frac{\gamma_0-1}{\beta_0^2}(\boldsymbol\beta_0\cdot\Delta\mathbf r_G)-\gamma_0c\Delta t_G\right]\boldsymbol\beta_0.
$$

For this selected pair of dates the result is $\Delta t_S\approx-2030.9644$ years and, in ICRF-oriented axes, $\Delta\mathbf r_S\approx(-0.08308,0.16936,0.07341)$ light-years, with magnitude 0.20242 light-years. The vector is about 102.57 degrees from the total present Earth velocity (Sun Galactic velocity plus Earth orbital velocity), with a 0.19757-light-year component perpendicular to that direction. It is, however, within 0.00645 degrees of the present Earth heliocentric orbital-velocity direction, with only about $2.28\times10^{-5}$ light-years of cross-track offset. This follows because the common solar Galactic drift largely cancels when we transform into the departure Earth-rest frame; the leading displacement is approximately the present Earth orbital velocity multiplied by the lookback. The earlier collinear sketch got a similar *distance* but represented the wrong physical velocity vectors. The explicit symmetric loop is rotationally symmetric, so the calculator now aligns its modeled travel axis with this target vector and passes its magnitude to the centerline solver. The drive's second-frame boost is a parameter of that constructed geometry; it is not identified with Earth's Galactic velocity.

This is a vector kinematic reconstruction with a local Galactic model, not a high-fidelity Galactic orbit integration. It still omits the ancient site's Earth-fixed orientation, observer location, stellar/planetary gravity perturbations on the solar system over millennia, and the sighting's uncertain time. A historical witness intercept remains unsolved. The calculator is reproducible with [`scripts/estimate_earth_target_state_3d.py`](../scripts/estimate_earth_target_state_3d.py).

### Testing the full closed loop against an illustrative 6 BCE scenario

The epoch 6 BCE October 17 is a numerical test input, not a date inferred from Matthew or established astronomical evidence. The companion event list associates 6 BCE with a proposed Jupiter-occultation hypothesis, but that proposed event is placed in March/April; October 17 is only a computational placeholder, not the occultation date or an inferred sighting date. Pairing the same month and day with the 2026 departure query may be a computational convenience, but that is an inference from the inputs. Six BCE is one date found in proposed chronologies, including Kepler’s, but the Star narrative does not determine it. A mission study should propagate an ensemble of candidate epochs and observer states.

The flat endpoint relation above does not test a point along the paper’s closed geodesic. To separate those questions, `scripts/solve_two_bubble_encounter.py` evaluates the paper’s explicit compact-support centerline and uniformly scales its time coordinate until an interior point reaches the 6 BCE Earth-center scenario vector after aligning the model axis with the transformed displacement. With the paper’s illustrative parameters $U=0.75$, $\alpha=10$, and $\omega=0.95$, the event lies at 91.96% of the return-frame transition. The vector-aligned first leg spans about 27,417 light-years and takes about 11,651 years in the departure frame; the current calculator gives 21,976.6339 years of traveler proper time to the crossing. Its departure-frame coordinate velocity there is $-0.00433897c$ (about $-1{,}301\,\mathrm{km\,s^{-1}}$); it is not an Earth-relative impact speed, because the historical Earth world-tube has not been matched to this centerline in the same local metric. The residual in the target position is below $4\times10^{-11}$ light-years, a numerical fit residual rather than physical precision. The encounter is an interior point, not a newly imposed endpoint, so the analytic centerline retains the source loop’s continuous tangent-matched closure. In the rotated loop coordinates, the source return centerline’s $x$ sidestep is complete and its centerline has returned to $x=y=0$ at the target. This matches the Earth-center vector after the model axis is rotated to it. It still is not an Earth-site intercept: the selected target is the planet center, and ancient site orientation and observer location are not supplied. The reproducible high-precision check is [`scripts/check_two_bubble_support_tangency.py`](../scripts/check_two_bubble_support_tangency.py). A common-chart centerline calculation exposed a sharper support-boundary issue in the original exact-touching profile ($D_x=2r_2$, zero early fade). On that baseline scaled profile, the outgoing and returning centers have the same departure-frame $t$ and $z$ at approximately $(t,z)=(6{,}199.8471\,\mathrm{yr},15{,}442.9549\,\mathrm{ly})$; transforming that return event gives $(\hat t,\hat z)\approx(-8{,}137.3772\,\mathrm{yr},16{,}317.5874\,\mathrm{ly})$. The event lies within both bubbles’ active time intervals. By then the outgoing center has $X=2r_2$, while the returning center has $\hat X=0$; the boost is along $z$, so their transverse separation is exactly $2r_2$. For equal spherical spatial supports of radius $r_2$, the two support boundaries therefore touch at this common event, with the contact point at their midpoint in $x$. Their nonzero interiors do not overlap at this event, but their **closed topological supports do**. The paper states the stronger condition $\operatorname{supp}\bm{\beta}\cap\operatorname{supp}\hat{\bm{\beta}}=\varnothing$ (and the analogous lapse condition), so the plotted profile with an exact $2r_2$ sidestep does not satisfy that strict condition if the support is the closure of the nonzero region. This is a support-boundary failure, not evidence of a finite-volume field collision. The earlier 3,748-year time-coordinate crossing was not itself the relevant overlap test. A local repair to the later tangency is available inside the paper’s broader ansatz, which permits the bubble center to follow an arbitrary smooth path $\mathbf r(t)$. Set both transverse sidesteps to $D_x=(2+\varepsilon)r_2$ with the same smooth-step time profile, preserving $X(T_2)=\hat X(\hat T_0)=D_x$ and zero transverse velocity at the joins. The $t,z$ centerline, loop closure, and traveler proper-time result are unchanged to the displayed precision: both transverse ramps occur in the initial unit-lapse co-moving segments, before the rest-frame transitions. For $\varepsilon=0.01$ and $r_2=1$ km, the later common-$(t,z)$ event has 10 m of transverse support clearance; the transverse-center speed peaks at about $1.75\times10^{-4}$ m/s for the 0.8-year ramp. **A separate handoff contact remains even with that sidestep.** At the source choice $t_2=T_2-u\gamma r_2$, the earliest event on the returning radius-$r_2$ support sphere maps to $t=t_2$. It is at $r_2/\gamma=661.438$ m from the outgoing center, inside that bubble’s 1 km spatial support, and on the return support boundary. Thus the closed supports touch at handoff. A strict repair is to end each compact support an additional $\delta=\kappa r_2/c$ before its centerline endpoint. With $\kappa=100$, this opens a 333.564 $\mu$s temporal gap at handoff; the lapse transition remains hundreds of years long in this scenario. The centerline and arrival event are unchanged, while the calculated traveler proper time shifts by about $-69.0\,\mu$s per earlier fade, below the notebook’s displayed year precision. The conservative positive-lapse bound becomes $r_2<(1-\omega)T_2/[u\gamma^2(35/16)+u\gamma+\kappa]$, or about 5.55 light-years for the reference parameters, still far above the 1 km example. The parameterized calculator and support diagnostic expose both margins. This treats the handoff boundary and the identified later contact, but it still does not prove global four-dimensional support separation or that the real ship fits. The visible hull-envelope proxy is $R_H=3.766$ m; with candidate $r_1=5$ m it leaves 1.234 m of nominal radial passenger-region margin, while the underground compartment remains unmeasured. Rebuild the shift and lapse from the modified center paths, then recompute the Einstein tensor, stress-energy, energy conditions, and all support intersections. The finite A.R.G.O. hull adds a separate containment and hazard-clearance problem. [Source compact-support definitions and sidestep](https://arxiv.org/html/2309.10072v3). [The source paper](https://arxiv.org/abs/2309.10072)

#### Does the transverse sidestep preserve the geodesic?

The source construction permits a smooth three-dimensional bubble-center path. In its initial unit-lapse segment, a concrete compact velocity field can be written in $c=1$ units as

$$
\mathbf v(t,\mathbf x)=\dot{\mathbf r}(t)F\!\left(\frac{|\mathbf x-\mathbf r(t)|}{r_2}\right),\qquad
F(q)=\begin{cases}\exp\!\left(1-\frac{1}{1-q^2}\right),&0\le q<1,\\0,&q\ge1.\end{cases}
$$

It has $F(0)=1$ and zero spatial gradient at the center, so with $a=1$, $N=1$, and $\bm\beta=a\mathbf v$, the centerline $(t,\mathbf r(t))$ is an Eulerian geodesic even while its prescribed transverse ramp moves. The ramp must finish with zero transverse velocity before the later rest-frame transition. The trajectory generator enforces this: for the current fit, its 0.8-year ramp is shorter than the modeled initial unit-lapse intervals of 11,068.7 years outbound and 10,746.4 years in the hatted return frame. The return bubble uses the analogous construction in its hatted frame. This timing check keeps the prescribed offset in the segment where the paper's central-geodesic argument applies; it does not build or integrate the complete 3+1 metric. This shows that the sidestep is allowed in principle by the source's 3D ansatz. [`verify_two_bubble_sidestep_geodesic.py`](../scripts/verify_two_bubble_sidestep_geodesic.py) checks the analytic central-geodesic identity and the ramp's endpoint derivatives; for the 2.01 km, 0.8-year example it gives a peak transverse center speed of $1.742\times10^{-4}$ m/s and acceleration $2.37\times10^{-11}$ m/s$^2$. That check covers only the initial unit-lapse segment. The route calculator still does not instantiate the full field, join it to the lapse transition, integrate through the complete metric, or compute its Einstein tensor and source. The displayed curve is therefore a candidate 3D geodesic construction, not a complete 3D metric solution. [General path and metric construction](https://arxiv.org/html/2309.10072v3#S2.SS2).

#### Whole-support separation: candidate numerical audit

For the illustrative baseline $U=0.75$, $\alpha=10$, $\omega=0.95$, the handoff and later tangency checks are supplemented by a three-case audit of the *prescribed pair of equal spherical supports*. With $r_2=1$ km, $D_x=2.01r_2$, and an early fade $\delta=100r_2/c$, the initial return sidestep has sampled $dT_S/d\hat t\ge1.51185$; its earliest support event stays at least $100$ km of light-travel distance after the outgoing support ends. Once the return sidestep is complete, the centers differ by $2.01r_2$ in the boost-transverse direction, leaving a 10 m gap between the spherical supports. The remaining case is a late return event whose departure-frame time falls inside the outgoing $0.8$-year sidestep ramp. A 200,000-interval Decimal scan, with the return support's Lorentz-tilted time window expanded by $u\gamma r_2$, finds its return-center route coordinate between 5,579.489 and 5,580.557 ly while the outgoing ramp remains within $1.10\times10^{-14}$ ly of the route origin. Subtracting both support radii leaves a sampled axial gap above $5.27\times10^{16}$ km. Reproduce with [`check_two_bubble_support_global.py`](../scripts/check_two_bubble_support_global.py).

This case split is numerical evidence for support separation only for that baseline profile; it closes the previously unexamined early-outgoing-ramp interval under its sampled assumptions. It is not a certified global proof: the narrow branch has not been bounded with interval arithmetic, the transverse path has not been substituted back into the metric and its Einstein tensor/source recomputed, and neither the finite hull nor astronomical hazards are included. It also does not transfer to the separately tuned 300-second parameter set. For that set ($U=0.9$, $\alpha\approx1.49\times10^9$, $\omega=0.999$), the same script samples $dT_S/d\hat t\approx-8.86\times10^8$ and a return-frame center speed of about $4.29\times10^8c$. The negative derivative is the intended backward-time condition in the source model, not by itself a failed timelike path. It invalidates the ordering premise of this three-case support argument, so the script marks `case_split_applicable=false`.

A separate direct screen now samples the **folded return support** in the common chart. A 100,001-point scan of the first return second finds one sign change in $dT/d\hat t$ over the 1-second root bracket and a sampled time-map maximum at $T=212.79305$ s, above the outgoing support's fade boundary at $212.56962$ s even after the $6.89\,\mu$s support-time tilt. The rising branch therefore has no sampled common event with the outgoing support; on the descending branch, each sampled common event time is root-solved against the return center, and the return sphere's longitudinal offset is scanned while its remaining transverse radius is minimized analytically. A grid-refinement run at 82 common times and 402 longitudinal offsets (32,964 bracketed event samples) puts the closest sampled return support point 26,435.5 km from the outgoing center, or 26,434.5 km beyond the outgoing 1 km support radius. The minimizing sample remains at the outgoing support's fade boundary, with the return sphere offset $-1$ km along its native $z$ axis. The rest of the active return interval, after its 60-second sidestep completes, was also sampled at 100,001 return times. Its latest common-chart center event is about 1,600.6 years before the outgoing departure, and the Lorentz time tilt of a 1 km return support is only $6.89\,\mu$s; sampled later-branch return events therefore remain outside the outgoing bubble's active time interval. Independently, once both sidesteps are complete, the center separation in the boost-transverse $x$ direction is $2.01r$, leaving a 0.01$r$ gap between ideal spherical supports at any shared event. Reproduce with [`check_two_bubble_support_folded_window.py`](../scripts/check_two_bubble_support_folded_window.py) and inspect its [sample report](./_static/data/two-bubble-tuned-folded-support-scan.json). These are refined but finite numerical screens: unsampled extrema and additional roots are not excluded by interval bounds, so global disjointness remains unproved. The transverse metric/source and finite-hull clearance also remain unverified. Neither the baseline diagnostic nor this folded-window scan is a navigation or safety certificate.

This is **not a safe encounter**. The vector-aligned target in this scenario is Earth’s center, so the centerline collision is immediate. The calculation includes no three-dimensional Earth or witness trajectory, gravity, finite hull or field-wall extent, collision envelope, or photon path to an observer. It shows that a point on the mathematical loop can be made to coincide with the selected date and approximate vector position; it does not navigate A.R.G.O. to a sighting. The interactive plot in the [kinematics notebook](notebooks/two-bubble-kinematics.ipynb) shows the full loop and labels the collision. A navigation solver must next model the complete Earth world tube and a three-dimensional clearance path, then solve null propagation from craft to witness in the same metric.

A separate retargeting experiment in the [kinematics notebook](notebooks/two-bubble-kinematics.ipynb) moves the selected event off Earth’s center. It assumes a spherical Earth of radius 6,371 km, chooses a 6,471 km center-to-point vector parallel to the modeled Earth-center displacement in the source ICRF/Galactic inertial frame, and treats the offset as simultaneous in that frame. The Lorentz transformation carries its nonzero departure-frame time offset ($16.750\,\mu$s) as well as its spatial offset (6,471.002 km). Re-solving the same loop family places a centerline point at that above-surface scenario while retaining the closed-loop construction; the first leg remains about 27,417 light-years and the closure event about 1,429 years before departure. This demonstrates event retargeting within the idealized family, not a Bethlehem site or a safe mission. Ancient Earth orientation, the real witness worldline, full-loop Earth clearance, the transformed finite hull/bubble tubes, and photon propagation through the field wall remain unsolved. There is also a definite endpoint failure in the current coordinate construction: the loop origin and closure are both the departure Earth-center event. With the notebook’s 6,371 km spherical-Earth benchmark, each endpoint has signed centerline clearance $-6,371$ km, so this loop intersects Earth twice. Moving only the ancient target above the surface does not change those endpoints. The next solver must anchor departure and return to the surface site, include its Earth-rotation velocity, and recompute continuous clearance for the full craft and field envelope. A separate dimensionality limit applies to the implementation. The source paper explicitly permits a smooth center path $\mathbf r(t)=(X,Y,Z)$ and constructs its shift from a velocity field aligned with that path; therefore a transverse sidestep is allowed in principle and is not itself a violation of the geodesic construction. In this Astrarium calculator, however, the analytic geodesic is evaluated only in the $1+1$ time/route-axis projection and the transverse offset is then attached by the plotting sampler. The code does not instantiate the corresponding full $3+1$ velocity field, shift, lapse, or metric and reintegrate the traveler geodesic through that field. The displayed 3D path remains a candidate extension of the source construction, not a verified 3D geodesic; surface navigation and collision-avoidance claims still require that full metric calculation. A 50,001-point finite-difference audit of the assembled plotted path finds event-coordinate join gaps below $1.5\times10^{-11}$ in the chosen $c=1$ coordinates and tangent mismatches below $6\times10^{-11}$. These are self-consistency residuals of the sampler, not a geodesic-equation residual. The curve also starts at rest in the Earth-center departure frame, whereas a surface site can rotate at up to $0.465\,\mathrm{km\,s^{-1}}$ relative to that center; without a specified site event and four-velocity match, the model does not describe a grounded launch.

### A lower bound for the symmetric endpoint extension

The nonzero-target endpoint extension above admits a useful parameter-independent scale check. Keep its assumptions: equal average bubble speeds $V>1$, frame speed $0<U<1$, first-leg duration $T>0$, and a target endpoint $C=(t_C,z_C)$ in the departure-comoving frame $S$. In units $c=1$, the endpoint equation is $t_C=aT+bz_C$, with

$$
a=\frac{2V-U(1+V^2)}{V-U},\qquad b=\frac{VU-1}{V-U}.
$$

For the time-travel branch $a<0$. Also,

$$
b+1=\frac{(V-1)(U+1)}{V-U}>0,\qquad 1-b=\frac{(V+1)(1-U)}{V-U}>0,
$$

so $-1<b<1$. Writing $L=-t_C>0$, the first-leg distance is

$$
D=VT=L(1-br)\frac{V}{-a},\qquad r=\frac{z_C}{t_C}.
$$

The symmetric CTC condition $U>2V/(1+V^2)$ gives $U(1+V^2)-2V>0$ [as derived for the published model](https://arxiv.org/abs/2309.10072). Since $U<1$ and $V>1$,

$$
V(V-U)-[U(1+V^2)-2V]=V^2+2V-U(V^2+V+1)>V-1>0,
$$

so $V/(-a)>1$. If the target is timelike-separated from departure ($|z_C|<|t_C|$), then $1-br\ge1-|r|>0$. Therefore

$$
D>|t_C|-|z_C|.
$$

With the notebook's central one-axis transformation for the 6 BCE scenario, this is $D>2030.80$ light-years; the selected published parameters give about 38,963 light-years. The lower bound persists as $U$ and $V$ are varied within this symmetric endpoint algebra, so parameter tuning cannot make this *endpoint construction* a local Solar-System route. It is not a theorem about every point along the published closed geodesic or every possible time-machine geometry. In particular, assigning a nonzero-displacement Earth event to $C$ does not solve the finite-support metric's endpoint tangent matching or the geodesic boundary-value problem. This is a kinematic obstruction for the proposed endpoint retargeting, not a navigated route or a universal no-go result.


**Frame-consistent target estimate.** Multiplying $230\,\mathrm{km\,s^{-1}}$ by 2,031 years gives 1.56 light-years in a Galactic frame, but that is not the target displacement $z_C$ in $S$: the published model's $S$ frame is the traveler's initial rest frame, and its illustrative first leg starts from rest there. The Sun's shared Galactic drift must be transformed together with A.R.G.O.'s departure velocity, while Earth's orbital velocity remains in the departure-frame target offset. For a one-axis scale case, assume the Sun's Galactic velocity and Earth's orbital velocity are collinear, with $\beta_s=v_s/c$, $\beta_e=v_e/c$, and $\beta_0=(\beta_s+\beta_e)/(1+\beta_s\beta_e)$ for A.R.G.O.'s departure speed in a Galactic inertial frame. Approximate the historical Earth center as sharing the Sun's linear Galactic drift and returning to the same heliocentric orbital phase, so $(\Delta t_G,\Delta z_G)=(-L,-\beta_s L)$. The Lorentz transform to the departure frame is

$$
\Delta t_S=\gamma_0(\Delta t_G-\beta_0\Delta z_G),\qquad
\Delta z_S=\gamma_0(\Delta z_G-\beta_0\Delta t_G),\qquad
\gamma_0=(1-\beta_0^2)^{-1/2}.
$$

For $L=2{,}031$ years, $v_s=230\,\mathrm{km\,s^{-1}}$, and Earth's mean orbital speed $v_e=29.78\,\mathrm{km\,s^{-1}}$, this gives $\Delta t_S\approx-2{,}030.9994$ years and $\Delta z_S\approx0.20175$ light-years. This $\Delta z_S$ is the spatial component of the separation between two Earth events after a Lorentz transformation into the assumed departure rest frame; it is not the distance Earth physically travels around its bounded solar orbit, nor a Bethlehem-site coordinate. It arises because the departure frame follows the present Earth's velocity, while the historical Earth is approximated as sharing the Sun's Galactic drift and returning to the same heliocentric orbital phase. The separate [DE441/local-Galactic worldline artifact](./_static/earth-worldline-intercept.json) places the 6 BCE geocenter about 1.64 light-years from the reference geocenter in its declared ICRF/Galactic frame; that spatial component is not directly comparable to this departure-frame $\Delta z_S$. The result here is a deliberately simplified collinear projection, not a reconstructed Earth or Bethlehem-observer worldline.

The calculator adds a projected sensitivity envelope of $\pm2$ AU for Earth's unknown orbital-phase difference, up to $0.465\,\mathrm{km\,s^{-1}}$ for an equatorial site's rotational velocity projected along the chosen axis, and $2.87$ AU for the local circular-Galactic-orbit curvature scale from $v_s^2/R$ with $R=8.2\,\mathrm{kpc}$. The rotational-velocity term is a first-order change in the transformed target coordinates when the departure rest frame is changed to match the rotating ground site's velocity; it is not the site's physical displacement accumulated over the lookback. It shifts **both** transformed space and time. For the stated 6 BCE test event, differentiating the full vector Lorentz transform gives a first-order target-coordinate time sensitivity of about $\pm9.91$ s for an unconstrained $0.465\,\mathrm{km\,s^{-1}}$ departure-site velocity perturbation. The notebook also reports separate worst-aligned coordinate-time scales of $0.780$ s for the $2$ AU orbital-phase position bound, $1.119$ s for the $2.87$ AU Galactic-curvature position bound, and $33.2\,\mu\mathrm{s}$ for the two-endpoint $2R_\oplus$ site-position bound. These are coordinate sensitivities, not changes in traveler proper time; the actual departure-site vector and every target event must be transformed together in a four-dimensional fit. Unknown current and ancient surface-site positions add a conservative spatial bound of $2R_\oplus\simeq12{,}742$ km, or $1.35\times10^{-9}$ light-years. Including this negligible positional term, the absolute one-axis spatial bounds give approximately $\Delta z_S=0.20175\pm0.00323$ light-years; none are statistical errors or a complete uncertainty budget. The circular-orbit and radius assumptions are illustrative, and exact Earth and observer states require an ephemeris in a declared frame. The site velocity must also be included in the departure four-velocity and launch match, which this endpoint-only screen does not solve.

Using the transformed target event and the same illustrative $V=2.353125$, $U=0.75$, the flat endpoint equation gives $T\approx16{,}558.02$ years and first-leg separation $VT\approx38{,}963.09$ light-years. The projected position envelope changes the first-leg time only by about $0.013$ years on either side. The target and departure events are timelike-separated in this flat extension: a straight segment from the target event back to departure would have speed about $-29.78\,\mathrm{km\,s^{-1}}$ in the chosen axis and proper duration about $2{,}030.9994$ years. This checks only endpoint separability. It does **not** show that this segment's tangent matches the return-bubble exit four-velocity, that the entire path is a smooth geodesic, or that the point is on the published CTG. The corrected endpoint still demands a galactic-scale excursion in algebra that assumes one flat inertial background and omits Galactic gravity. This is a diagnostic failure of the endpoint extension as a mission-scale route, not a Bethlehem trajectory. Choosing a different inertial frame is allowed, but then the initial state, target event, and both leg transformations must all be transformed consistently. Neither version retargets or integrates the paper's compact-support metric. The calculation is reproducible with [`scripts/estimate_two_bubble_ctc.py`](../scripts/estimate_two_bubble_ctc.py); it does not close a CTG through the Bethlehem observation region or establish that the narrative describes a physical moving object. [The source construction's initial rest frame and example parameters](https://arxiv.org/html/2309.10072v3)

(phoenix-encounter-gap)=
**Bethlehem encounter gap.** The published construction gives a closed loop: after positive proper time, the test traveler returns to the *same spacetime event* where it began. It does not give an open-ended vehicle that arrives at an earlier event and then proceeds to a distinct later departure event; the Bethlehem-era encounter must lie on the closed loop, with a future-directed continuation around it. The nonzero-endpoint equation above is only a flat-background kinematic extension for one leg; it is not a retargeted compact-support metric or a closed loop through a historically constrained event. A valid reference mission must solve the entire CTG, include a candidate event region and the rays to the Magi, then check closure back to a declared event/state under the chosen self-consistency rule. The source narrative supplies no exact date, observer coordinates, angular track, range, or duration, so those must remain scenario inputs with broad uncertainty rather than invented measurements. The corrected endpoint is an illustrative Lorentz-transformed scale case, not a reconstructed Earth/Magi worldline; its one-axis collinearity assumption is especially inadequate for collision screening. Both supports must stay disjoint, the finite hull must fit in each passenger region, and $N>0$ everywhere. Replacing the paper's spherical supports with the oblate profile in Section 4.1 is another unproved change: that unit-lapse density integral does not determine the source tensor for the non-unit-lapse CTG metric. This extension needs an independent Einstein-tensor, energy-condition, and collision calculation.

The bubble route must still collision-check the hull and external bodies in a common local frame. In addition, the geometry changes photon and matter trajectories through the wall; a physical encounter model must propagate light from the craft to candidate observers through the same metric, include wall stress-energy and radiation interactions, and compare the predicted apparent path with the source narrative. In multi-pass scenarios, compare every pass's hull world-tube and field region at common spacetime events and specify a self-consistency/interaction rule. Treating two plotted passes as the same craft does not establish that their metrics can coexist without collision, destructive field interaction, or causal inconsistency.

(crew-experience)=
### 4.3 Crew experience and the weak-interaction hypothesis

The CTC geometry gives A.R.G.O. a precise temporal orientation: along the hull worldline, proper time $\tau$ increases and the crew's physical records, metabolism, and memory formation proceed locally in their ordinary thermodynamic direction. The exterior epoch $E(\tau)$, defined by calibrated clocks outside the bubble, can decrease on part of the route. In this limited sense the crew would encounter external epochs in reverse order while living forward aboard the ship. That is not consciousness itself running backward, and it does not reverse photons or all processes in the crew's local frame. A candidate simulator should track both functions, along with the map from exterior events to onboard observations.

Calling that experience unpleasant or disorienting is a plausible narrative/biological hypothesis, not a prediction of general relativity. The metric alone supplies no psychology. Nor does visiting earlier epochs automatically make the craft unable to interact with people there: local interactions remain possible whenever the relevant worldlines and fields causally meet. A superluminal bubble horizon may limit communication or control between the interior and exterior in some configurations, but it does not by itself make the hull invisible or prevent an encounter. Therefore “they do not interact because they experience time backward” is not an explanation established by this model.

For the product hypothesis, define an interaction policy and propagate signals through the selected metric: crew-to-witness light, witness-to-ship light or matter, radio, heat, and any hull/bubble emission. Predict whether a witness could see, hear, or otherwise detect the craft, and what control messages could reach the crew. Compare those predictions against a preregistered corpus of reports, including non-interactions and failed observations to avoid selecting only apparent matches. A useful hypothesis is that the encounter is brief or weak because the ship's geometry and mission policy constrain signaling, while the crew's reversed external chronology makes sustained coordination difficult. That remains speculative until it yields distinctive, independently testable predictions.

The wormhole geometry in Sections 2–3 must satisfy Einstein's field equation

$$
G_{\mu\nu}=\frac{8\pi G}{c^4}T_{\mu\nu}.
$$

For the static, spherical Morris–Thorne geometry in classical Einstein gravity, the throat flare-out condition requires violation of the null energy condition (NEC) somewhere at or near the throat: for some null vector $k^\mu$, $T_{\mu\nu}k^\mu k^\nu<0$. “Exotic matter” here is a statement about this stress-energy condition; it is not a specified material or a proposed engineering recipe. The warp-bubble models also require a source tensor derived from their own metric; wormhole and bubble source calculations cannot be interchanged.

As a diagnostic example only, set $\Phi=0$ and choose the shape function $b(r)=r_0^2/r$, so $ds^2=-c^2dt_w^2+dr^2/(1-r_0^2/r)+r^2d\Omega^2$. In a static orthonormal frame, the throat energy density and radial pressure are

$$
\epsilon(r_0)=-\frac{c^4}{8\pi G r_0^2},\qquad
p_r(r_0)=-\frac{c^4}{8\pi G r_0^2},\qquad
\epsilon+p_r=-\frac{c^4}{4\pi G r_0^2}<0.
$$

This is the source required by the chosen idealized metric under the Einstein equation; it is not evidence such a source exists. Its magnitude scales as $r_0^{-2}$, and the example says nothing by itself about total integrated energy, formation, dynamic stability, quantum state realizability, or backreaction.

Using the 2022 CODATA values $c=299\,792\,458\ \mathrm{m\,s^{-1}}$ and $G=6.67430\times10^{-11}\ \mathrm{m^3\,kg^{-1}\,s^{-2}}$, a throat radius $r_0=1\ \mathrm m$ gives $\epsilon(r_0)\approx-4.82\times10^{42}\ \mathrm{J\,m^{-3}}$, equivalent by division by $c^2$ to about $-5.36\times10^{25}\ \mathrm{kg\,m^{-3}}$. Increasing the radius to 10 m reduces this local magnitude by a factor of 100, to $4.82\times10^{40}\ \mathrm{J\,m^{-3}}$. These are local orthonormal-frame values for this specific static metric, not estimates of the total negative energy required: integrating a source requires the full spatial profile and matching to the exterior, and a physically realizable quantum state must be shown to produce it.

Wormhole-specific unresolved issues include:

1. **Source and energy conditions.** A complete model needs a covariantly conserved stress-energy tensor $\nabla_\mu T^{\mu\nu}=0$, a physical matter/field theory producing it, and consistency with observational and quantum-field constraints. Quantum fields can violate pointwise energy conditions, but that fact does not establish macroscopic, long-lived wormhole support.
2. **Formation and control.** The thought experiment assumes an already existing traversable wormhole and controlled transport of one mouth. No known process creates, enlarges, moves, or stabilizes such an object. Separately, the warp CTC assumes prescribed compact bubble supports and lapse profiles; no known actuator or matter theory forms or controls them, and superluminal bubble horizons constrain crew control.
3. **Backreaction and chronology horizon.** As a configuration approaches chronology violation, semiclassical stress-energy and stability may invalidate the fixed-background solution. Hawking's chronology-protection conjecture is an influential proposal, not a theorem resolving every spacetime.
4. **Initial-value and consistency problems.** CTC spacetimes can fail to admit ordinary global Cauchy data. A simulator must declare whether it imposes global self-consistency, a boundary-value solution, branching histories, or another rule; choosing one changes the model's predictions.
5. **Tidal and radiation hazards.** A navigable throat must meet constraints on tidal curvature, acceleration, traversal duration, radiation and particle flux, mouth environment, and structural clearance. These are not captured by endpoint positions or a simple collision radius.

The moving-mouth wormhole and two-bubble warp CTC are separate conditional GR constructions with unresolved source problems. The single-bubble unit-lapse model is not a temporal drive, while the published two-bubble metric is a mathematical CTC solution for a test traveler with a continuous timelike path. None of these establishes a realizable temporal drive or a mission to a historical sighting.

## 5. Continuous route and navigation state

Represent a mission as a connected, piecewise-smooth curve $\gamma:[\tau_0,\tau_1]\rightarrow\mathcal{M}$, with continuous tangent at segment boundaries. Segments can include exterior approach, bubble transport, the lapse/shift rest-frame transition, flat-space intervals, a second bubble leg in a Lorentz-boosted chart, and (for the wormhole comparator) throat transit. The manifold atlas may change between segments, but the physical event, four-velocity, vehicle state, and proper time must match under the chart transition. No segment may be replaced by a zero-duration state assignment.

At wormhole mouths, impose explicit matching conditions for the induced geometry and the traveler state. For warp drives, supply lapse and shift profiles, finite support, frame transformations, and the conditions that keep (N>0) and the metric at least (C^2). At every transition, the simulation must match the same event, tangent, and craft state, transport attitude consistently, and include any thin-shell surface stress-energy if a junction is used. These are inputs to the field-and-motion model, not hidden implementation details.

For a hazard worldline $h_i(\lambda)$, collision is an invariant world-tube intersection: let $\mathcal W_v$ be the vehicle's occupied spacetime tube and $\mathcal H_i$ the hazard's occupied tube, including physical extent and stated uncertainty. A collision occurs if $\mathcal W_v\cap\mathcal H_i
e\varnothing$. A safety margin enlarges these tubes in a declared local rest-space geometry; it is not an extra coordinate-time offset. If the finite-body tubes or uncertainty sets cannot be mapped through the throat geometry, clearance is unknown. The reduced Astrarium screen

$$
\|\mathbf r(\tau)-\mathbf b_i(T(\tau))\|>R_i+M_i
$$

is valid only on exterior segments where both states are expressed in a shared local frame and event chart. It cannot be continued through a wormhole by carrying one heliocentric position vector across chart boundaries. Through the throat, screen against the throat's geometry, supporting fields, trapped radiation, and other travelers/objects in the throat. After exit, evaluate hazards in the destination exterior at the actual matched exit event.

The route result must include: the selected metric and parameter source; wormhole mouth histories or warp lapse/shift supports; endpoint/event matching and uncertainty; traveler proper-time duration; four-velocity and control history; curvature/tidal exposure; stress-energy/energy-condition diagnostics; event and frame conventions; external ephemeris/hazard coverage; and numerical error bounds. Unknown source physics or uncovered hazards force an **unknown clearance** result.

## 6. Falsifiable mathematical checks for a simulator

Even without an engineering realization, an implementation of this conditional model can be tested against mathematical invariants:

1. **Worldline continuity:** at every segment and chart boundary, compare the same manifold event and tangent after applying the transition map. Position, four-velocity, attitude state, and onboard proper time may not reset.
2. **Timelike normalization:** verify $g_{\mu\nu}u^\mu u^\nu=-c^2$ along the full route within a declared integration tolerance.
3. **Local future direction:** choose a continuous time orientation and verify each local tangent is future-directed in its chart. A decrease in one exterior $T$ label is not itself evidence of past-directed local motion.
4. **Clock-map closure:** compare the numerical mouth-to-mouth map against the specified clock transport, gravitational redshift, throat transit, and boundary matching; propagate parameter uncertainty.
5. **CTC criterion:** only report a CTC after the complete future-directed route returns to the same spacetime event (or a declared event-equivalent state), with positive proper time and timelike tangent everywhere.
6. **Convergence:** refine geodesic/control integration and event detection until exit event, proper time, closest approach, and curvature exposure converge under stated bounds.
7. **Energy source audit:** calculate $T_{\mu\nu}=c^4G_{\mu\nu}/(8\pi G)$, verify $\nabla_\mu T^{\mu\nu}=0$, evaluate relevant energy conditions and averaged/quantum bounds, and report any failure. Passing these algebraic checks does not establish that the tensor is physically realizable.

These checks validate the solver against its assumptions. They do not validate the assumptions against nature.

## 7. Consequence for historical sighting navigation

An Astrarium/A.R.G.O. sighting destination is an uncertain exterior spacetime region inferred from observation records, not a measured vehicle worldline. Under this candidate, a traveler cannot simply reverse a route or assign the reported coordinates and date to the craft. A conditional past-arrival route must specify the selected geometry (two-bubble field history or wormhole mouth world tubes and matching map), the continuous path and event/frame maps, the resulting exterior trajectory, the witness/view geometry, and a globally consistent causal model. No field history, mouth geometry, or time-offset data exists for any sighting; therefore Astrarium can currently reconstruct reports and model hypothetical encounters, but cannot claim to navigate physically to a historical sighting or establish that a traveler caused one.

For the stationary-ship version of the mission, the causal bookkeeping is stricter. Let $S$ be a later control event on A.R.G.O.'s Earth-bound worldline, and $p$ the earlier Earth event where the ship's influence creates or redirects light. A future-directed channel $S\le p$ combined with the ordinary timelike return $p\ll S$ forms a closed timelike curve. The candidate is therefore not just a short information route: it must model a chronology-violating channel and state how the complete loop is made self-consistent. The subsequent photon path to a witness must also be integrated and its predicted angular track, flux, spectrum, and duration compared with the historical account. This requirement does not follow from the two-bubble traveler calculation; it is an additional boundary-value problem for a field sourced by stationary A.R.G.O.

The candidate suggests a useful software boundary: keep the ordinary celestial propagator, the temporal-geometry model, and the route/collision solver separate but coupled through explicit event/frame interfaces. A future implementation can first reproduce the published two-bubble trajectory and a synthetic wormhole metric in toy spacetimes, then connect exterior segments to solar-system ephemerides only after event/frame matching and hazard propagation are validated. This must not be presented as an operational solar-system time machine.

## 8. Conclusion

The two-bubble construction supplies a published continuous timelike test-particle route that closes into its past in a prescribed metric. It is retained here as a technical comparison, not as the route or signal mechanism for A.R.G.O. The moving-mouth traversable wormhole is another conditional comparator; neither it nor the two-bubble construction supplies a demonstrated signal shortcut for the minutes-long mission. A single unit-lapse Alcubierre-type bubble has a global time function and cannot deliver a traveler to an earlier exterior epoch; the oblate source-density integral in this appendix applies only to that separate single-bubble ansatz. No known source theory, formation mechanism, control system, stability analysis, finite-hull coupling, or verified Earth/observer-worldline intercept has been established. The Star narrative is not precise enough to supply an intercept. The earlier stationary radial-shift ansatz remains disqualified as a physical drive because its negative coordinate-time rate is removable.

The contribution here is a transparent comparison, a flat-background endpoint relation with a reproducible calculator, and an auditable density-slice integral for a separate oblate single-bubble metric. The endpoint relation is not a solution of the full two-bubble Einstein/geodesic problem and does not close a loop through the Bethlehem-era observation region; the source integral is not a source calculation for the CTG geometry. This note is not a new solution to Einstein's equations or evidence for time travel. A research submission should state these novelty limits plainly, have the axisymmetric source calculation independently checked, and undergo expert review before being described as publishable physics. The consciousness/low-interaction idea below is a phenomenological hypothesis, not an implication of the CTC geometry. A feasible temporal drive would additionally require a physical source, controllable hull worldline, and a causal/self-interaction rule for repeated visits.

## References

- Caldwell, R. R., & Langlois, D. (2001). “Shortcuts in the fifth dimension.” *Nuclear Physics B*, 598, 293–307. [arXiv:gr-qc/0103070](https://arxiv.org/abs/gr-qc/0103070). The paper studies gravitational-signal shortcuts in a brane-world setting where ordinary matter is confined to the brane.
- Cembranos, J. A. R., Dobado, A., & Maroto, A. L. (2003). “Brane-World Dark Matter.” *Physical Review Letters*, 90, 241301. [doi:10.1103/PhysRevLett.90.241301](https://doi.org/10.1103/PhysRevLett.90.241301). A model-specific dark-matter candidate, not a propulsion proposal.
- Pourtsidou, A., Skordis, C., & Copeland, E. J. (2013). “Models of coupled dark matter to dark energy.” [arXiv:1307.0458](https://arxiv.org/abs/1307.0458). Constructs explicit scalar–dark-matter coupling models and studies their cosmological perturbations, CMB, and matter power spectra; it does not propose a localized actuator or time machine.
- NASA/STScI, [Point-mass gravitational microlensing equations](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2013/06/STScI-01EVSRBB8T21MXEQZD5YPHQWW2.pdf), including the Einstein angle and image positions.
- NASA, [Dark matter](https://science.nasa.gov/dark-matter/), overview of dark matter's inferred gravitational effects and transparency to visible light in the standard model used here.
- T. Bronzwaer, J. Davelaar, Z. Younsi, M. Mościbrodzka, H. Falcke, M. Kramer, and L. Rezzolla, [“RAPTOR—I. Time-dependent radiative transfer in arbitrary spacetimes,” *Astronomy & Astrophysics* 613, A2 (2018)](https://doi.org/10.1051/0004-6361/201732149). Describes radiative transfer along null geodesics and the invariant specific intensity $I_\nu/\nu^3$.
- Ellis, H. G. (1973). “Ether flow through a drainhole: A particle model in general relativity.” *Journal of Mathematical Physics*, 14, 104–118. [doi:10.1063/1.1666161](https://doi.org/10.1063/1.1666161). Exact two-ended throat sourced by a scalar field with reversed kinetic polarity.
- Mironov, S., & Volkova, V. (2023). “In hot pursuit of a stable wormhole in beyond Horndeski theory.” *Physical Review D*, 107, 104061. [doi:10.1103/PhysRevD.107.104061](https://doi.org/10.1103/PhysRevD.107.104061). Gives a static scalar–tensor wormhole example satisfying specified high-frequency perturbative stability conditions; low-frequency tachyonic modes remain unconstrained.
- Dima, A., & Vernizzi, F. (2018). “Vainshtein screening in scalar-tensor theories before and after GW170817: Constraints on theories beyond Horndeski.” *Physical Review D*, 97, 101302(R). [doi:10.1103/PhysRevD.97.101302](https://doi.org/10.1103/PhysRevD.97.101302). Uses GW170817, pulsar, and stellar-structure data to constrain parameters in beyond-Horndeski classes.
- Tattersall, O. J., Ferreira, P. G., & Lagos, M. (2018). “Speed of gravitational waves and black hole hair.” *Physical Review D*, 97, 084005. [doi:10.1103/PhysRevD.97.084005](https://doi.org/10.1103/PhysRevD.97.084005). Examines how the gravitational-wave speed constraint restricts cosmologically relevant modified-gravity models and their compact-object solutions.
- Abdulkhamidov, F., Nedkova, P., Rayimbaev, J., Kunz, J., & Ahmedov, B. (2024). “Parameter constraints on traversable wormholes within beyond Horndeski theories through quasiperiodic oscillations.” *Physical Review D*, 109, 104074. [doi:10.1103/PhysRevD.109.104074](https://doi.org/10.1103/PhysRevD.109.104074). Fits a specific wormhole model to X-ray-binary QPO observations; this is not a direct detection of a wormhole.
- Ford, L. H., & Roman, T. A. (1996). “Quantum Field Theory Constrains Traversable Wormhole Geometries.” *Physical Review D*, 53, 5496–5507. [arXiv:gr-qc/9510071](https://arxiv.org/abs/gr-qc/9510071).
- Lobo, F. S. N., & Visser, M. (2004). “Fundamental Limitations on `Warp Drive' Spacetimes.” *Classical and Quantum Gravity*, 21, 5871–5892. [arXiv:gr-qc/0406083](https://arxiv.org/abs/gr-qc/0406083).

- M. Alcubierre, [“The warp drive: hyper-fast travel within general relativity,” *Classical and Quantum Gravity* 11, L73–L77 (1994)](https://arxiv.org/abs/gr-qc/0009013). Includes the prescribed bubble metric, timelike central trajectory, energy-condition violations, and global-hyperbolicity discussion.
- A. Bobrick and G. Martire, [“Introducing physical warp drives,” *Classical and Quantum Gravity* 38, 105009 (2021)](https://arxiv.org/abs/2102.06824). General warp-drive framework, propulsion requirement, positive-energy subluminal examples, and analysis of flattened Alcubierre profiles; they note that generalizing positive-energy solutions to axisymmetry remains open.
- M. Alcubierre and F. S. N. Lobo, [“Warp drive basics,” *Fundamental Theories of Physics* (2021)](https://arxiv.org/abs/2103.05610). Review of energy conditions, horizons, causal loops, and the onboard-control problem for superluminal bubbles.
- M. Shoshany and J. Snodgrass, [“Warp drives and closed timelike curves,” *Classical and Quantum Gravity* 41, 205005 (2024)](https://arxiv.org/abs/2309.10072). Explicit two-bubble metric with smooth rest-frame transitions, compact supports, and a closed timelike geodesic; it prescribes the geometry but does not provide a physical source or construction mechanism.
- M. S. Morris, K. S. Thorne, and U. Yurtsever, [“Wormholes, Time Machines, and the Weak Energy Condition,” *Physical Review Letters* 61, 1446–1449 (1988)](https://doi.org/10.1103/PhysRevLett.61.1446). Shows conditionally how a traversable wormhole with a relativistic mouth-clock offset can become a time machine; it assumes a wormhole can be created and maintained.
- NASA GSFC, [Does the Sun move around the Milky Way?](https://starchild.gsfc.nasa.gov/docs/StarChild/questions/question18.html), source for the approximate 230 km/s Galactic-motion scale used in the rough endpoint estimate.
- J. Bland-Hawthorn and O. Gerhard, [“The Galaxy in Context: Structural, Kinematic, and Integrated Properties,” *Annual Review of Astronomy and Astrophysics* 54 (2016)](https://doi.org/10.1146/annurev-astro-081915-023441), review adopting $R_0=8.2\pm0.1\,\mathrm{kpc}$ for the Sun's Galactocentric radius; $8.2\,\mathrm{kpc}$ is used here only as an illustrative circular-orbit scale.
- NASA NSSDC, [Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html), source for Earth's mass parameter, reference radius, and escape velocity used in the idealized departure baseline.
- F. M. Wu, P. Gangopadhyay, H. S. Ogawa, and D. L. Judge (1988), [“The hydrogen density of the local interstellar medium and an upper limit to the galactic glow determined from Pioneer 10 ultraviolet photometer observations,” *The Astrophysical Journal* 331](https://ntrs.nasa.gov/citations/19880062082). Reports an asymptotic local hydrogen density estimate around $0.05$–$0.06\,\mathrm{cm^{-3}}$ under the stated heliospheric models.
- A. K. Dupree and S. L. Baliunas (1977), [“Deuterium and hydrogen in the local interstellar medium,” *The Astrophysical Journal* 218](https://ntrs.nasa.gov/citations/19780031572). Reports different neutral-hydrogen densities toward Capella and Alpha Centauri, illustrating local directional variation.
- S. V. Krasnikov, [“Hyperfast travel in general relativity,” *Physical Review D* 57, 4760–4772 (1998)](https://arxiv.org/abs/gr-qc/9511068). A distinct spacetime-tube construction; its causal and energy requirements should not be conflated with a single Alcubierre bubble.
- M. S. Morris, K. S. Thorne, and U. Yurtsever, [“Wormholes, Time Machines, and the Weak Energy Condition,” *Physical Review Letters* 61, 1446–1449 (1988)](https://doi.org/10.1103/PhysRevLett.61.1446).
- M. S. Morris and K. S. Thorne, [“Wormholes in spacetime and their use for interstellar travel: A tool for teaching general relativity,” *American Journal of Physics* 56, 395–412 (1988)](https://doi.org/10.1119/1.15620).
- S. W. Hawking, [“Chronology protection conjecture,” *Physical Review D* 46, 603–611 (1992)](https://doi.org/10.1103/PhysRevD.46.603).
- M. V. de S. Silva, G. Alencar, R. N. Costa Filho, R. M. P. Neves, and C. R. Muniz, [“Traversable wormholes sourced by dark matter in loop quantum cosmology,” *European Physical Journal Plus* 140, 289 (2025)](https://doi.org/10.1140/epjp/s13360-025-06214-2).
- A. Ashtekar, A. Corichi, and P. Singh, [“Robustness of key features of loop quantum cosmology,” *Physical Review D* 77, 024046 (2008)](https://doi.org/10.1103/PhysRevD.77.024046), establishing the critical-density scale in the homogeneous improved-dynamics model.
- J. I. Read, [“Dark matter in the Solar neighbourhood,” *Journal of Physics G* 48, 084001 (2021)](https://doi.org/10.1088/1361-6633/ac24e7), review of local-density estimates and their uncertainties.
- L. H. Ford and T. A. Roman, [“Quantum field theory constrains traversable wormhole geometries,” *Physical Review D* 53, 5496–5507 (1996)](https://arxiv.org/abs/gr-qc/9510071).
- J. L. Friedman et al., [“Cauchy problem in spacetimes with closed timelike curves,” *Physical Review D* 42, 1915–1930 (1990)](https://doi.org/10.1103/PhysRevD.42.1915).
- B. S. Kay, M. J. Radzikowski, and R. M. Wald, [“Quantum Field Theory on Spacetimes with a Compactly Generated Cauchy Horizon,” *Communications in Mathematical Physics* 183, 533–556 (1997)](https://arxiv.org/abs/gr-qc/9603012). This theorem identifies a breakdown of the standard Hadamard condition at certain Cauchy-horizon base points; it is a serious obstruction, but not by itself a universal proof that all time-machine spacetimes are impossible.
- NIST/CODATA, [2022 recommended values of the fundamental physical constants](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf), used for the numerical scale above.
