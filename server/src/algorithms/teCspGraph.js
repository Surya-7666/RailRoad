/**
 * Time-Expanded Constrained Shortest Path (TE-CSP) Graph Builder
 * Stitches a feeder Indian Railways train leg (Origin -> Transfer Hub)
 * with an onward Intercity Bus leg (Transfer Hub -> Destination)
 * respecting station-to-bus-stand transfer time and safety buffers.
 */

function timeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function computeLayoverMinutes(trainArrivalHHMM, busDepartureHHMM) {
  const arrMin = timeToMinutes(trainArrivalHHMM);
  const depMin = timeToMinutes(busDepartureHHMM);
  let diff = depMin - arrMin;
  if (diff < 0) {
    diff += 24 * 60; // Next-day midnight rollover
  }
  return diff;
}

export function buildStitchedCandidates({ hub, trainLegs = [], busLegs = [] }) {
  const candidates = [];

  const minLayover = hub.minSafeBufferMinutes || 45;
  const maxLayover = hub.maxSafeBufferMinutes || 240;
  const transferWalkMin = hub.transferTimeMinutes || 20;

  for (const train of trainLegs) {
    const trainDur = Number(train.durationMinutes) || 0;
    const trainFare = Number(train.fareInr) || 0;

    for (const bus of busLegs) {
      const busDur = Number(bus.durationMinutes) || 0;
      const busFare = Number(bus.fareInr) || 0;

      const layoverMinutes = computeLayoverMinutes(train.arrivalTime, bus.departureTime);

      // Temporal Feasibility Constraint: layover must fit inside [minSafeBuffer, maxSafeBuffer]
      if (layoverMinutes < minLayover || layoverMinutes > maxLayover) {
        continue;
      }

      const netSlackMinutes = layoverMinutes - transferWalkMin;
      const totalDurationMinutes = trainDur + layoverMinutes + busDur;
      const totalFareInr = trainFare + busFare;

      // Seat certainty combines bus seat availability and train confirmation likelihood
      const busSeatFactor = (bus.seatsAvailable || 0) >= 5 ? 1.0 : 0.75;
      const hasConfirmedTrainClass = Array.isArray(train.classOptions)
        ? train.classOptions.some((c) => c.isAvailable)
        : false;
      const trainStatusFactor =
        hasConfirmedTrainClass || train.availabilityStatus === 'AVAILABLE' ? 1.0 : 0.65;
      const seatCertainty = Number(((busSeatFactor + trainStatusFactor) / 2).toFixed(2));

      candidates.push({
        id: `stitch_${train.identifier}_${hub.stationCode}_${bus.identifier}`,
        tier: 'STITCHED_RESCUE',
        hubCode: hub.stationCode,
        hubName: hub.stationName,
        hubCity: hub.city,
        busStandName: hub.busStandName,
        layoverMinutes,
        netSlackMinutes,
        totalDurationMinutes,
        totalFareInr,
        seatCertainty,
        legs: [
          {
            mode: 'TRAIN',
            operatorOrTrainName: train.trainName,
            identifier: train.identifier,
            fromCode: train.fromCode,
            fromName: train.fromName,
            toCode: hub.stationCode,
            toName: hub.stationName,
            departureTime: train.departureTime,
            arrivalTime: train.arrivalTime,
            durationMinutes: trainDur,
            fareInr: trainFare,
            availabilityStatus: train.availabilityStatus || 'AVAILABLE',
            classOptions: train.classOptions || []
          },
          {
            mode: 'TRANSFER',
            operatorOrTrainName: `Auto / Walk to ${hub.busStandName}`,
            identifier: `${hub.stationCode}-TRANSFER`,
            fromCode: hub.stationCode,
            fromName: hub.stationName,
            toCode: hub.city.toUpperCase(),
            toName: hub.busStandName,
            departureTime: train.arrivalTime,
            arrivalTime: bus.departureTime,
            durationMinutes: layoverMinutes,
            fareInr: 0,
            availabilityStatus: `${netSlackMinutes}m safety cushion`,
            classOptions: []
          },
          {
            mode: 'BUS',
            operatorOrTrainName: bus.operatorName,
            coachType: bus.coachType || '',
            isAc: Boolean(bus.isAc),
            hasSleeper: Boolean(bus.hasSleeper),
            hasSeater: Boolean(bus.hasSeater),
            rating: bus.rating || null,
            identifier: bus.identifier,
            fromCode: hub.city.toUpperCase(),
            fromName: hub.busStandName,
            toCode: bus.toCode,
            toName: bus.toName,
            departureTime: bus.departureTime,
            arrivalTime: bus.arrivalTime,
            durationMinutes: busDur,
            fareInr: busFare,
            originalFareInr: bus.originalFareInr || null,
            availabilityStatus: `${bus.seatsAvailable ?? 10} seats left`,
            classOptions: bus.classOptions || []
          }
        ]
      });
    }
  }

  return candidates;
}