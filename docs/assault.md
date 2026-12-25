# Local invasion opponent

The native simulator runs one planner for all attacking squads. A preset changes body parts, boosts and team size. There is no beginner protection, target-player check or intentional delay to make the opponent weaker.

Each tick the attacker sees room objects, terrain and the previous action log. It cannot inspect the defender's new orders. Both sides submit their actions to the same room processor.

- **Approach.** The planner selects a living lead and traces a route to a tower, spawn or fallback objective. It prices layered barriers by the estimated time to break them. A ranger can help break a wall from three tiles away. A dismantler with no combat escort detours around hostile creeps.
- **Squads.** Up to six squads enter concurrently. Each introduces one creep per tick when its gate has space. Shared gates rotate priority. Each squad follows up to 24 ordered waypoints before pursuing its objective. The lead must come within one tile of each point. For controller missions only an active claimer advances the route.
- **Movement.** Formations scale up to 6×6 on open terrain. A shared minimum-cost assignment resolves destinations across squads each tick, including swaps in narrow passages. The squad can wait briefly for healers, withdraw under unsustainable fire and resume the assault.
- **Controller.** The room processor resolves `attackController` and upgrade blocking. A controller-only mission ends on the first successful attack. In a mixed raid the base objectives determine victory. Track the successful attack count and the remaining upgrade block separately.
- **Combat.** The planner estimates incoming damage after armor, reserves healing before a tower volley, checks for rampart cover, coordinates fire and compares a single ranged shot with a mass attack. Predicted damage and target choices are estimates. The processor computes actual hits, fatigue and healing.
- **Limits.** Healers cannot replace lost offensive parts. Impassable terrain, safe mode, defender repairs or sustained damage can stop a raid. A squad's formation can break up when movement is constrained. The planner uses no remote bot process and makes no network requests.

## Squad templates

The simulator and MCP share one set of templates. These are adaptations for comparing local defenses. Team composition and the choice of default are PowerToys decisions.

| Preset | Composition | Reference |
| --- | --- | --- |
| `quad` (default) | Four identical ranged healers with tier 3 boosts. Each body splits TOUGH and MOVE into two groups. | JonathanSafer [RCL 8 quad body](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/src/config/types.ts#L269-L281) and [boost choices](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/src/roles/quad.ts#L24-L29) |
| `duo` | One dismantler and one healer, each with 16 TOUGH, 24 role parts and 10 MOVE | JonathanSafer [RCL 8 breaker and medic](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/src/config/types.ts#L337-L376) |
| `scout`, `elite` | One unboosted melee scout or a tier 3 squad pairing a dismantler, melee fighter and siege ranger with three medics | Overmind [role patterns](https://github.com/bencbartlett/Overmind/blob/5eca49a0d988a1f810a11b9c73d4d8961efca889/src/creepSetups/setups.ts#L189-L352) scaled to 50 parts |
| `siege` | A tier 2 dismantler, ranger and two medics | Original PowerToys control squad |
| `claim` | One claimer with 20 TOUGH, 20 CLAIM and 10 MOVE (12,700 energy), a ranged guard and two healers | PowerToys controller suppression |
| `mass` | Nine sets of a dismantler, a quad ranger, a ranged guard and a healer, moving as one squad | PowerToys formation stress test |

## Design references

This is an independent implementation for the local simulator. The following links identify the specific revisions consulted.

| Project | Reference | Relevant ideas |
| --- | --- | --- |
| Overmind, Ben Bartlett ([MIT](https://github.com/bencbartlett/Overmind/blob/5eca49a0d988a1f810a11b9c73d4d8961efca889/LICENSE)) | [CombatIntel](https://github.com/bencbartlett/Overmind/blob/5eca49a0d988a1f810a11b9c73d4d8961efca889/src/intel/CombatIntel.ts#L511-L595), [CombatTargeting](https://github.com/bencbartlett/Overmind/blob/5eca49a0d988a1f810a11b9c73d4d8961efca889/src/targeting/CombatTargeting.ts#L17-L43) | Incoming damage, healing reach, predicted hits and target cover |
| Screeps, Jordan Safer and Jonathan Safer ([MIT](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/LICENSE)) | [Quad](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/src/roles/quad.ts#L258-L329), [breakthrough paths](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/src/roles/quad.ts#L607-L664), [breaker and medic](https://github.com/JonathanSafer/screeps/blob/5707235a07bfc0ad2c644e08e73ddfd84f3da59c/src/roles/breaker.ts#L121-L180) | Regrouping after entry, coordinated advance, breach selection and withdrawal |

Run `node --test tests/assault.test.js` to exercise the planner and a synthetic six-tower defense in the bundled engine. The fixtures require no credentials.
