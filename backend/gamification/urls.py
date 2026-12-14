from . import views

volunteer = {
    "challengeBoard": views.board,
    "createChallenge": views.change,
    "editChallenge": views.change,
    "deleteChallenge": views.delete,
    "awardChallenge": views.award,
    "gemBalances": views.wallet,
}
