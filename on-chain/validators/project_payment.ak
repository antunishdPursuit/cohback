//// Local fixture for release of one already reserved project payment.

use aiken/collection/list
use aiken/interval
use cardano/address
use cardano/assets
use cardano/transaction.{
  Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}

pub type Action {
  Release
}

validator project_payment(
  learner: ByteArray,
  mentor: ByteArray,
  reviewer: ByteArray,
  policy: ByteArray,
  deadline: Int,
) {
  spend(
    _datum: Option<Data>,
    _action: Action,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect [input] = tx.inputs
    expect [payout] = tx.outputs
    let range = tx.validity_range
    let before = interval.is_entirely_before(range, deadline)
    // POSIX times are integer milliseconds. The handoff includes the deadline.
    let after = interval.is_entirely_after(range, deadline - 1)
    let approved = before && list.has(tx.extra_signatories, mentor) || after && list.has(
      tx.extra_signatories,
      reviewer,
    )
    let expected = assets.from_asset(policy, "TEST", 80)
    and {
      mentor != reviewer,
      learner != mentor,
      learner != reviewer,
      !interval.is_empty(range),
      approved,
      input.output_reference == own_ref,
      assets.is_zero(tx.mint),
      assets.without_lovelace(input.output.value) == expected,
      payout.address == address.from_verification_key(learner),
      assets.without_lovelace(payout.value) == expected,
      assets.lovelace_of(input.output.value) == assets.lovelace_of(payout.value) + tx.fee,
    }
  }

  else(_) {
    fail
  }
}

// Synthetic hash bytes, never wallet keys. Day 3 at 17:00 from the demo epoch.
const due = 234000000

const learner_id = #"11111111111111111111111111111111111111111111111111111111"

const jo = #"22222222222222222222222222222222222222222222222222222222"

const mina = #"33333333333333333333333333333333333333333333333333333333"

const test_policy = #"44444444444444444444444444444444444444444444444444444444"

fn release(
  signer: ByteArray,
  from: Int,
  through: Int,
  recipient: ByteArray,
  amount: Int,
) -> Bool {
  release_with_roles(jo, mina, signer, from, through, recipient, amount)
}

fn release_with_roles(
  mentor: ByteArray,
  reviewer: ByteArray,
  signer: ByteArray,
  from: Int,
  through: Int,
  recipient: ByteArray,
  amount: Int,
) -> Bool {
  let ref = OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }
  let reserved = Output {
    address: address.from_script(
      #"55555555555555555555555555555555555555555555555555555555",
    ),
    value: assets.from_lovelace(3000000) |> assets.add(test_policy, "TEST", 80),
    datum: NoDatum,
    reference_script: None,
  }
  let paid = Output {
    ..reserved,
    address: address.from_verification_key(recipient),
    value: assets.from_lovelace(2700000)
      |> assets.add(test_policy, "TEST", amount),
  }
  let tx = Transaction {
    ..placeholder,
    inputs: [Input { output_reference: ref, output: reserved }],
    outputs: [paid],
    fee: 300000,
    extra_signatories: [signer],
    validity_range: interval.between(from, through),
  }
  project_payment.spend(
    learner_id,
    mentor,
    reviewer,
    test_policy,
    due,
    None,
    Release,
    ref,
    tx,
  )
}

test mentor_before_deadline() {
  release(jo, due - 1000, due - 1, learner_id, 80)
}

test handoff_at_deadline() {
  release(mina, due, due + 1000, learner_id, 80)
}

test reject_early_program_review() {
  !release(mina, due - 1000, due - 1, learner_id, 80)
}

test reject_late_mentor() {
  !release(jo, due, due + 1000, learner_id, 80)
}

test reject_ambiguous_interval() {
  !release(mina, due - 1000, due + 1000, learner_id, 80)
}

test reject_wrong_recipient() {
  !release(mina, due, due + 1000, jo, 80)
}

test reject_wrong_quantity() {
  !release(jo, due - 1000, due - 1, learner_id, 79)
}

test reject_learner_as_mentor() {
  !release_with_roles(
    learner_id,
    mina,
    learner_id,
    due - 1000,
    due - 1,
    learner_id,
    80,
  )
}

test reject_learner_as_backup() {
  !release_with_roles(
    jo,
    learner_id,
    learner_id,
    due,
    due + 1000,
    learner_id,
    80,
  )
}

test reject_identical_reviewers() {
  !release_with_roles(jo, jo, jo, due, due + 1000, learner_id, 80)
}
