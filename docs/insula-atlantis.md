# Insula Atlantis and the Castalian charter

Open **Navigation**, search for **Insula Atlantis** and choose its Fae entry. **Warp** switches between Great Meteor today, the lower ocean around 9600 BCE, and the imagined island. Only Fae adds the 400 m uplift. The real seamount is submerged at both modeled sea levels.

## A walk to the spring

From the lower dashboard choose **Walk**. Face the armillary sphere and follow the stone avenue from Garden quay. The bridges climb through the three inhabited rings to the colonnade around Castalia’s spring. Each ring has a promenade on both sides of its buildings. Drag to look, use the arrow buttons or WASD to walk, and hold Shift for a faster pace. Escape returns to the city view. The location menu takes you directly to each district or out to the whole island.

## Who gets to study when the harvest fails?

Castalia's civic experiment draws on the division of work, education and limits on private wealth among guardians in Plato’s *Republic*, Books II–IV and VII. The [Stanford Encyclopedia of Philosophy overview](https://plato.stanford.edu/entries/plato-ethics/) gives the philosophical context. Universal access to study, occupational mobility, rotating stewards and the allocation rules below are choices for this fictional society.

Open **Council**. You can reassign workers, resize the grain reserve and compare a normal harvest with a persistent drought. Each change reruns the scenario from the same initial conditions. The district descriptions explain the civic ideals. The numerical model tests provisioning, without assuming that meeting food needs proves the city is just.

| District | Responsibility | Public question |
|---|---|---|
| Garden quay | Grow food on common plots | Can every resident eat before surplus is sold? |
| Agora | Exchange goods and train apprentices | Who benefits from the surplus? |
| Academy | Teach children and adults | Can people retrain when the city needs different skills? |
| Water court | Maintain shared waterworks | What share of labour protects the harvest? |
| Council | Publish accounts and rotate stewardship | Can decision makers profit from their own allocations? |
| Castalia | Observe seasons and keep records | What evidence would justify changing the charter? |

## Reading the public accounts

The city has 12,000 residents. One annual ration feeds one resident. Crafts and stewardship take 15% and 5% of labour respectively. The sliders set the shares for teaching and waterworks. Growers receive the remainder. These are shares of aggregate labour, not a head count of adults or children.

For teaching and water shares T and W in percentage points, the annual harvest is rounded to the nearest ration.

```text
grower fraction = (80 − T − W) / 100
teaching factor = 1 + 0.32 × (1 − exp(−T / 14))
water factor    = 0.65 + 0.48 × (1 − exp(−W / 12))
harvest         = 12,000 × grower fraction × 1.6 × teaching factor × water factor
```

Persistent drought reduces the annual harvest by 28%. The granary starts with 1,800 rations and loses 4% of stored grain each year. Residents share available grain equally up to one ration each. The city stores the remainder up to the chosen capacity, then exchanges anything left. Stewards rotate among the six districts each season.

**Try a comparison.** The default charter harvests 12,139 rations in season one. With drought, the same charter harvests 8,740. Even after using all 1,728 surviving stored rations, the city covers only 87.2% of needs. Expanding an empty granary cannot solve that shortage. Try reallocating labour and examine what that costs the Academy.

## Warp and the limits of the model

The elapsed-time scrubber and Warp dial use the same exponential range from zero to one million years. At zero the Council previews the first harvest. At a positive whole year it shows that season under unchanged policy. Stocks follow an exact recurrence with spoilage, so long projections can be evaluated directly. The selected geographic era remains fixed. These are hypothetical steady-policy scenarios, not forecasts of population, geology, climate or technology.

The island uses NOAA ETOPO 2022 relief. Architecture, household provisioning, the spring and all civic institutions are fictional. The bathymetric grid does not supply street-level measurements.
