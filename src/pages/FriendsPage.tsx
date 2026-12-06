import { motion } from 'motion/react'
import { Link } from 'react-router'
import { AsyncButton } from '../components/AsyncButton'
import { ConfirmAction } from '../components/ConfirmAction'
import { AddFriendForm } from '../components/friends/AddFriendForm'
import { SocialList, SocialRow, SocialSection } from '../components/friends/SocialSection'
import { Icon } from '../components/Icon'
import { ApiError } from '../lib/api'
import { loanTitle, returnMessage, revokeMessage } from '../lib/loans'
import type { Friend, FriendRequest, Loan } from '../lib/types'
import { useSession } from '../state/session'
import { useSocial } from '../state/social'
import { useToasts } from '../state/toasts'
import { press } from '../styles/motion'

type Run = (action: () => Promise<unknown>, success: string) => Promise<void>

function useRun(reload: () => Promise<void>): Run {
  const { notify } = useToasts()
  return async (action, success) => {
    try {
      await action()
      notify(success)
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Something went wrong', 'error')
    } finally {
      await reload()
    }
  }
}

export function FriendsPage() {
  const { client } = useSession()
  const { friends, loans, status, reload } = useSocial(client)
  const run = useRun(reload)

  const lendRequests = loans?.incoming.filter((loan) => loan.status === 'PENDING') ?? []
  const lentOut = loans?.incoming.filter((loan) => loan.status === 'ACTIVE') ?? []
  const borrowed = loans?.outgoing ?? []

  return (
    <div className="stats-page">
      <header className="topbar">
        <motion.div whileTap={press}>
          <Link to="/" className="icon-button" aria-label="Back to library">
            <Icon name="back" />
          </Link>
        </motion.div>
        <h1 className="stats-page__title">Friends</h1>
      </header>

      <main className="stats-page__main friends-page__main">
        <AddFriendForm onAdded={reload} />

        {status === 'error' && (
          <p className="stats-page__error">Friends could not be loaded. Try again in a moment.</p>
        )}

        {friends && friends.incoming.length > 0 && (
          <SocialSection title="Friend requests">
            <SocialList>
              {friends.incoming.map((request) => (
                <IncomingRequestRow key={request.id} request={request} run={run} />
              ))}
            </SocialList>
          </SocialSection>
        )}

        {lendRequests.length > 0 && (
          <SocialSection title="Loan requests">
            <SocialList>
              {lendRequests.map((loan) => (
                <LoanRequestRow key={loan.id} loan={loan} run={run} />
              ))}
            </SocialList>
          </SocialSection>
        )}

        {lentOut.length > 0 && (
          <SocialSection title="Lent out">
            <SocialList>
              {lentOut.map((loan) => (
                <SocialRow
                  key={loan.id}
                  primary={loanTitle(loan)}
                  secondary={`lent to ${loan.borrower.username}`}
                >
                  <ConfirmAction
                    label="Revoke"
                    confirmLabel="Yes, revoke"
                    message={revokeMessage(loan)}
                    onConfirm={() =>
                      run(() => client.endLoan(loan.id), `Revoked “${loanTitle(loan)}”`)
                    }
                  />
                </SocialRow>
              ))}
            </SocialList>
          </SocialSection>
        )}

        {borrowed.length > 0 && (
          <SocialSection title="Borrowed">
            <SocialList>
              {borrowed.map((loan) => (
                <BorrowedRow key={loan.id} loan={loan} run={run} />
              ))}
            </SocialList>
          </SocialSection>
        )}

        {friends && friends.outgoing.length > 0 && (
          <SocialSection title="Sent requests">
            <SocialList>
              {friends.outgoing.map((request) => (
                <SocialRow key={request.id} primary={request.user.username} secondary="Pending">
                  <AsyncButton
                    className="button button--ghost"
                    onClick={() =>
                      run(() => client.deleteFriendRequest(request.id), 'Request withdrawn')
                    }
                  >
                    Withdraw
                  </AsyncButton>
                </SocialRow>
              ))}
            </SocialList>
          </SocialSection>
        )}

        {friends && (
          <SocialSection title="Friends">
            {friends.friends.length === 0 ? (
              <p className="stats-card__empty">No friends yet. Add someone by their username.</p>
            ) : (
              <SocialList>
                {friends.friends.map((friend) => (
                  <FriendRow key={friend.id} friend={friend} run={run} />
                ))}
              </SocialList>
            )}
          </SocialSection>
        )}
      </main>
    </div>
  )
}

function IncomingRequestRow({ request, run }: { request: FriendRequest; run: Run }) {
  const { client } = useSession()
  const name = request.user.username
  return (
    <SocialRow primary={name} secondary="wants to be friends">
      <AsyncButton
        className="button button--ghost"
        onClick={() => run(() => client.deleteFriendRequest(request.id), 'Request declined')}
      >
        Decline
      </AsyncButton>
      <AsyncButton
        className="button button--primary"
        onClick={() =>
          run(() => client.acceptFriendRequest(request.id), `You and ${name} are now friends`)
        }
      >
        Accept
      </AsyncButton>
    </SocialRow>
  )
}

function LoanRequestRow({ loan, run }: { loan: Loan; run: Run }) {
  const { client } = useSession()
  return (
    <SocialRow primary={loanTitle(loan)} secondary={`requested by ${loan.borrower.username}`}>
      <AsyncButton
        className="button button--ghost"
        onClick={() => run(() => client.endLoan(loan.id), 'Loan request declined')}
      >
        Decline
      </AsyncButton>
      <AsyncButton
        className="button button--primary"
        onClick={() =>
          run(
            () => client.acceptLoan(loan.id),
            `Lent “${loanTitle(loan)}” to ${loan.borrower.username}`,
          )
        }
      >
        Accept
      </AsyncButton>
    </SocialRow>
  )
}

function BorrowedRow({ loan, run }: { loan: Loan; run: Run }) {
  const { client } = useSession()
  const pending = loan.status === 'PENDING'
  return (
    <SocialRow
      primary={loanTitle(loan)}
      secondary={`from ${loan.owner.username} · ${pending ? 'Pending' : 'Borrowed'}`}
    >
      {pending ? (
        <AsyncButton
          className="button button--ghost"
          onClick={() => run(() => client.endLoan(loan.id), 'Request withdrawn')}
        >
          Withdraw
        </AsyncButton>
      ) : (
        <ConfirmAction
          label="Return"
          confirmLabel="Yes, return"
          message={returnMessage(loan)}
          onConfirm={() => run(() => client.endLoan(loan.id), `Returned “${loanTitle(loan)}”`)}
        />
      )}
    </SocialRow>
  )
}

function FriendRow({ friend, run }: { friend: Friend; run: Run }) {
  const { client } = useSession()
  return (
    <SocialRow primary={<Link to={`/friends/${friend.id}`}>{friend.username}</Link>}>
      <ConfirmAction
        label="Unfriend"
        confirmLabel="Yes, unfriend"
        message={`Ends all loans between you and ${friend.username}, in both directions.`}
        onConfirm={() =>
          run(() => client.unfriend(friend.id), `You are no longer friends with ${friend.username}`)
        }
      />
    </SocialRow>
  )
}
