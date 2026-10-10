improvements:
inside /crm and /contracts
move tabs to be besides of breadcrumb
meaning only for these twos do this logic
flex justify-between items-start
and for mobile it should be flex-col right

/crm Overview tab those 3 tables are not responsive
see other pages tables UI
they are shown as Cards for each table
meaning they are not scrollable
so make 3 tables sections to be responsive on mobile

for all of /contract page when we select client in input field
it shows details of contract as card
remove this accross all tabs forms
so when we Select Client in form it only selects client without showing any details of a client or card...

fix currrent custom date picker inside project used accross everywhere
it currently on mobile is not shown correclty and seems like it is full width and height
fix this issue
besides add Months too
currently when we click on date it shows current month but if we want to choose 8 month later we have to click arrow right or left
instead we should click on month for e.g and it should show list of months as grid so we can select them easily this way too

since we have kpis inside /crm and /contract overview
remove all other kpis currently shown in any tabs
meaning both in backend and frontend inside /crm and /contract page tabs
but keep them inside Overview tabs in both pages
