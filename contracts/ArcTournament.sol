// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Entry-fee tournament: players join paying entry; organizer declares winners; prize pool split by ranks.
contract ArcTournament {
    enum Status { Open, Closed, Settled }
    struct Tournament { address organizer; string name; string game; uint256 entryFee; uint256 maxPlayers; uint256 prizePool; uint256 feeBps; Status status; uint256 createdAt; }
    Tournament[] public tournaments;
    mapping(uint256 => address[]) public players;
    mapping(uint256 => mapping(address => bool)) public joined;
    mapping(uint256 => address[]) public winners; // index 0 = 1st
    event TournamentCreated(uint256 indexed id, address organizer, string name, uint256 entryFee);
    event Joined(uint256 indexed id, address player);
    event Settled(uint256 indexed id, address[] winners);
    function create(string calldata name, string calldata game, uint256 entryFee, uint256 maxPlayers, uint256 feeBps) external {
        require(entryFee > 0 && maxPlayers > 1 && feeBps <= 2000, "Invalid");
        tournaments.push(Tournament(msg.sender, name, game, entryFee, maxPlayers, 0, feeBps, Status.Open, block.timestamp));
        emit TournamentCreated(tournaments.length-1, msg.sender, name, entryFee);
    }
    function join(uint256 id) external payable {
        Tournament storage t = tournaments[id];
        require(t.status == Status.Open && !joined[id][msg.sender], "Cannot join");
        require(players[id].length < t.maxPlayers, "Full");
        require(msg.value == t.entryFee, "Wrong fee");
        joined[id][msg.sender] = true; players[id].push(msg.sender); t.prizePool += msg.value;
        emit Joined(id, msg.sender);
    }
    function close(uint256 id) external {
        Tournament storage t = tournaments[id];
        require(msg.sender == t.organizer && t.status == Status.Open, "Cannot close");
        t.status = Status.Closed;
    }
    // ranks: winners[0]=1st gets 50%, [1]=2nd 30%, [2]=3rd 20% (of pool after organizer fee). Up to 3.
    function settle(uint256 id, address[] calldata ranked) external {
        Tournament storage t = tournaments[id];
        require(msg.sender == t.organizer && t.status != Status.Settled, "Cannot settle");
        require(ranked.length >= 1 && ranked.length <= 3, "1-3 winners");
        t.status = Status.Settled;
        uint256 orgFee = t.prizePool * t.feeBps / 10000;
        uint256 pool = t.prizePool - orgFee;
        uint16[3] memory split = [uint16(5000), 3000, 2000];
        uint256 distributed;
        for (uint256 i = 0; i < ranked.length; i++) {
            uint256 share = ranked.length == 1 ? pool : (pool * split[i] / 10000);
            winners[id].push(ranked[i]);
            distributed += share;
            (bool ok,) = payable(ranked[i]).call{value: share}(""); require(ok,"fail");
        }
        uint256 remainder = t.prizePool - distributed;
        if (remainder > 0) { (bool ok,) = payable(t.organizer).call{value: remainder}(""); require(ok,"f"); }
        emit Settled(id, ranked);
    }
    function getTournament(uint256 id) external view returns (Tournament memory) { return tournaments[id]; }
    function getPlayers(uint256 id) external view returns (address[] memory) { return players[id]; }
    function getWinners(uint256 id) external view returns (address[] memory) { return winners[id]; }
    function totalTournaments() external view returns (uint256) { return tournaments.length; }
}