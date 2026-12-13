//// Reference validator for linear vesting.
//// A thin wrapper that dispatches on the redeemer and delegates to the
//// reusable logic in `contracts_library/vesting/linear.ak`. Consumers may use this script
//// as-is or embed the `linear` functions in their own validator.

// Adapted from ContractsLibrary v0.2.0. Grant fixtures and tests added below.
use aiken/interval
use cardano/address.{VerificationKey}
use cardano/assets
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use contracts_library/vesting/linear
use contracts_library/vesting/types.{
  Cancel, Claim, VestedAsset, VestingDatum, VestingRedeemer,
}

validator linear_vesting {
  spend(
    datum: Option<VestingDatum>,
    redeemer: VestingRedeemer,
    own_ref: OutputReference,
    self: Transaction,
  ) {
    expect Some(vesting_datum) = datum
    when redeemer is {
      Claim -> {
        expect Some(own_input) = find_input(self.inputs, own_ref)
        linear.validate_claim(vesting_datum, own_input.output, self)
      }
      Cancel -> linear.validate_cancel(vesting_datum, self)
    }
  }

  else(_) {
    fail
  }
}

// Synthetic identifiers only. The outputs exercise the spending rule in isolation.
const contributor = #"11111111111111111111111111111111111111111111111111111111"

const manager = #"22222222222222222222222222222222222222222222222222222222"

const policy = #"33333333333333333333333333333333333333333333333333333333"

fn claim_at(now: Int, signer: ByteArray, held: Int, remaining: Int) -> Bool {
  let grant = VestingDatum {
    beneficiary: VerificationKey(contributor),
    locker: VerificationKey(manager),
    vesting: [VestedAsset { policy, name: "TEST", total: 100 }],
    start_time: 1000,
    end_time: 2000,
    recovery_time: 3000,
  }
  let ref = OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }
  let locked = fn(qty) {
    Output {
      address: address.from_script(
        #"44444444444444444444444444444444444444444444444444444444",
      ),
      value: assets.from_lovelace(2000000) |> assets.add(policy, "TEST", qty),
      datum: InlineDatum(grant),
      reference_script: None,
    }
  }
  let tx = Transaction {
    ..placeholder,
    inputs: [Input { output_reference: ref, output: locked(held) }],
    outputs: if remaining == 0 {
      []
    } else {
      [locked(remaining)]
    },
    validity_range: interval.after(now),
    extra_signatories: [signer],
  }
  linear_vesting.spend(Some(grant), Claim, ref, tx)
}

test before_start_keeps_every_token() {
  !claim_at(999, contributor, 100, 99)
}

test midpoint_partial_claim() {
  claim_at(1500, contributor, 100, 80)
}

test midpoint_rejects_second_withdrawal_after_limit() {
  !claim_at(1500, contributor, 50, 49)
}

test end_releases_balance() {
  claim_at(2000, contributor, 80, 0)
}

test manager_cannot_claim_for_contributor() fail {
  claim_at(1500, manager, 100, 80)
}

test uneven_grant_rounds_down() {
  linear.vested_quantity(101, 1000, 2000, 1500) == 50
}
