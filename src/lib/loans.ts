import type { Book, Friends, Loan, Loans } from './types'

export function pendingRequestCount(friends: Friends | null, loans: Loans | null): number {
  const friendRequests = friends?.incoming.length ?? 0
  const loanRequests = loans?.incoming.filter((loan) => loan.status === 'PENDING').length ?? 0
  return friendRequests + loanRequests
}

export function bookLoanFor(bookId: string, loans: Loans | null): Loan | null {
  return loans?.outgoing.find((loan) => loan.book?.id === bookId) ?? null
}

export function libraryLoanFrom(ownerId: string, loans: Loans | null): Loan | null {
  return loans?.outgoing.find((loan) => loan.book === null && loan.owner.id === ownerId) ?? null
}

export function returnLoanFor(book: Book, loans: Loans | null): Loan | null {
  if (!book.owner) return null
  const active = (loan: Loan | null) => (loan?.status === 'ACTIVE' ? loan : null)
  return active(bookLoanFor(book.id, loans)) ?? active(libraryLoanFrom(book.owner.id, loans))
}

export function loanTitle(loan: Loan): string {
  return loan.book?.title ?? 'Whole library'
}

export function returnMessage(loan: Loan): string {
  return loan.book
    ? `“${loan.book.title}” leaves your library. Your progress is kept.`
    : `Returns every book you borrowed from ${loan.owner.username}. Your progress is kept.`
}

export function revokeMessage(loan: Loan): string {
  return loan.book
    ? `${loan.borrower.username} loses access to “${loan.book.title}”.`
    : `${loan.borrower.username} loses access to your whole library.`
}
